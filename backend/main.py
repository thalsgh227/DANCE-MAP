
from typing import List, Optional, Literal
from decimal import Decimal
from datetime import date, time, datetime, timezone

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, and_, text

from database import get_db, engine, Base, update_database_schema
from models import Academy, DanceClass, Genre, Event, ShortTermClass, DataMetadata

from auth import (
    authenticate_admin,
    create_access_token,
    get_current_admin,
    ACCESS_TOKEN_EXPIRE_MINUTES,
)


app = FastAPI(title="DANCE MAP API")


def add_missing_columns():
    with engine.begin() as conn:
        conn.execute(text("""
            ALTER TABLE events
            ADD COLUMN IF NOT EXISTS registration_url TEXT;
        """))

        conn.execute(text("""
            ALTER TABLE short_term_classes
            ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
        """))

        conn.execute(text("""
            ALTER TABLE short_term_classes
            ADD COLUMN IF NOT EXISTS genres JSON;
        """))

        # 기존 genre 컬럼이 존재하는 경우에만 데이터 이전
        conn.execute(text("""
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1
                    FROM information_schema.columns
                    WHERE table_schema = current_schema()
                      AND table_name = 'short_term_classes'
                      AND column_name = 'genre'
                ) THEN
                    EXECUTE '
                        UPDATE short_term_classes
                        SET genres = json_build_array(genre)
                        WHERE genres IS NULL
                          AND genre IS NOT NULL
                          AND genre <> ''''
                    ';
                END IF;
            END $$;
        """))

        conn.execute(text("""
            UPDATE short_term_classes
            SET genres = '[]'::json
            WHERE genres IS NULL;
        """))

        conn.execute(text("""
            ALTER TABLE short_term_classes
            ALTER COLUMN genres SET DEFAULT '[]'::json;
        """))

        conn.execute(text("""
            ALTER TABLE short_term_classes
            ALTER COLUMN genres SET NOT NULL;
        """))

        conn.execute(text("""
            ALTER TABLE short_term_classes
            DROP COLUMN IF EXISTS genre;
        """))
        
Base.metadata.create_all(bind=engine)
update_database_schema()
add_missing_columns()


# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://localhost:5173","https://172.30.91.29:5173", "https://dance-map-taupe.vercel.app",  "https://dance-kouv2uhxn-dance-map.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# 수업 등록 및 수정 요청 형식
class DanceClassCreate(BaseModel):
    genre: str = Field(min_length=1, max_length=50)
    class_name: Optional[str] = Field(default=None, max_length=100)
    teacher_name: Optional[str] = Field(default=None, max_length=50)
    level: Literal["초급", "중급", "고급", "전체"]
    day_of_week: Optional[int] = Field(default=None, ge=0, le=6)
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    price: Optional[int] = Field(default=None, ge=0)


# 학원 등록 및 수정 요청 형식
class AcademyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    address: str = Field(min_length=1)
    latitude: Decimal = Field(ge=-90, le=90)
    longitude: Decimal = Field(ge=-180, le=180)
    phone: Optional[str] = None
    website: Optional[str] = None

    classes: List[DanceClassCreate] = Field(default_factory=list)

class AdminLoginRequest(BaseModel):
    username: str
    password: str

class GenreCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)

class GenreUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=50)


# 배틀·공연 등록 및 수정 요청 형식
class EventCreate(BaseModel):
    category: Literal["BATTLE", "PERFORMANCE", "ETC"]
    genre: str = Field(min_length=1, max_length=50)
    title: str = Field(min_length=1, max_length=150)

    address: str = Field(min_length=1)
    latitude: Decimal = Field(ge=-90, le=90)
    longitude: Decimal = Field(ge=-180, le=180)

    event_date: date
    start_time: Optional[time] = None
    end_time: Optional[time] = None

    registration_url: Optional[str] = None

    description: Optional[str] = None


# 단기 클래스 등록 및 수정 요청 형식
class ShortTermClassCreate(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    genres: List[str] = Field(min_length=1)

    address: Optional[str] = None
    latitude: Optional[Decimal] = Field(default=None, ge=-90, le=90)
    longitude: Optional[Decimal] = Field(default=None, ge=-180, le=180)

    start_date: date
    end_date: date

    start_time: Optional[time] = None
    end_time: Optional[time] = None

    registration_url: Optional[str] = None
    description: Optional[str] = None

    @model_validator(mode="after")
    def validate_period_coordinates_and_genres(self):
        if self.end_date < self.start_date:
            raise ValueError("종료일은 시작일보다 빠를 수 없습니다.")

        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("위도와 경도는 함께 입력하거나 모두 비워야 합니다.")

        # 공백 제거 및 중복 장르 제거
        self.genres = list(dict.fromkeys(
            genre.strip()
            for genre in self.genres
            if genre.strip()
        ))

        if not self.genres:
            raise ValueError("장르를 하나 이상 선택해야 합니다.")

        if any(len(genre) > 50 for genre in self.genres):
            raise ValueError("장르 이름은 50자 이하여야 합니다.")

        return self
    
# 학원 정보 직렬화
def academy_to_dict(academy, classes):
    return {
        "id": academy.id,
        "name": academy.name,
        "address": academy.address,

        
        "latitude": float(academy.latitude),
        "longitude": float(academy.longitude),
        "phone": academy.phone,
        "website": academy.website,
        "genres": list(set(c.genre for c in classes)),
        "levels": list(set(c.level for c in classes)),
        "classes": [
            {
                "id": c.id,
                "genre": c.genre,
                "class_name": c.class_name,
                "teacher_name": c.teacher_name,
                "level": c.level,
                "day_of_week": c.day_of_week,
                "start_time": (
                    c.start_time.strftime("%H:%M")
                    if c.start_time else None
                ),
                "end_time": (
                    c.end_time.strftime("%H:%M")
                    if c.end_time else None
                ),
                "price": c.price,
            }
            for c in classes
        ],
    }


# 학원 조회 공통 함수
def find_academy(db: Session, academy_id: int):
    academy = (
        db.query(Academy)
        .filter(Academy.id == academy_id)
        .first()
    )

    if academy is None:
        raise HTTPException(
            status_code=404,
            detail="해당 학원을 찾을 수 없습니다.",
        )

    return academy


# 해당 학원의 수업 조회
def get_academy_classes(db: Session, academy_id: int):
    return (
        db.query(DanceClass)
        .filter(DanceClass.academy_id == academy_id)
        .all()
    )


# 이벤트 정보 직렬화
def event_to_dict(event):
    return {
        "id": event.id,
        "category": event.category,
        "genre": event.genre,
        "title": event.title,
        "address": event.address,
        "latitude": float(event.latitude),
        "longitude": float(event.longitude),
        "event_date": event.event_date.isoformat(),
        "start_time": (
            event.start_time.strftime("%H:%M")
            if event.start_time else None
        ),
        "end_time": (
            event.end_time.strftime("%H:%M")
            if event.end_time else None
        ),
        "registration_url": event.registration_url,
        "description": event.description,
    }


def short_term_class_to_dict(item: ShortTermClass):
    return {
        "id": item.id,
        "title": item.title,
        "genres": item.genres or [],

        "address": item.address,
        "latitude": (
            float(item.latitude)
            if item.latitude is not None
            else None
        ),
        "longitude": (
            float(item.longitude)
            if item.longitude is not None
            else None
        ),

        "start_date": (
            item.start_date.isoformat()
            if item.start_date is not None
            else None
        ),
        "end_date": (
            item.end_date.isoformat()
            if item.end_date is not None
            else None
        ),

        "start_time": (
            item.start_time.strftime("%H:%M")
            if item.start_time is not None
            else None
        ),
        "end_time": (
            item.end_time.strftime("%H:%M")
            if item.end_time is not None
            else None
        ),

        "registration_url": item.registration_url,
        "description": item.description,

        "created_at": (
            item.created_at.isoformat()
            if item.created_at is not None
            else None
        ),
    }

# 이벤트 조회 공통 함수
def find_event(db: Session, event_id: int):
    event = (
        db.query(Event)
        .filter(Event.id == event_id)
        .first()
    )

    if event is None:
        raise HTTPException(
            status_code=404,
            detail="해당 이벤트를 찾을 수 없습니다.",
        )

    return event

# 전체 데이터 마지막 변경 시각 갱신
def update_last_updated(db: Session):
    metadata = (
        db.query(DataMetadata)
        .filter(DataMetadata.id == 1)
        .first()
    )

    if metadata is None:
        metadata = DataMetadata(id=1)
        db.add(metadata)
    else:
        metadata.last_updated_at = func.now()

    db.flush()

# 마지막 데이터 변경 날짜 조회
@app.get("/last-updated")
def get_last_updated(db: Session = Depends(get_db)):
    metadata = (
        db.query(DataMetadata)
        .filter(DataMetadata.id == 1)
        .first()
    )

    if metadata is None:
        return {"last_updated_at": None}

    updated_at = metadata.last_updated_at

    # DB에서 timezone 정보 없이 반환된 경우 UTC로 처리
    if updated_at.tzinfo is None:
        updated_at = updated_at.replace(tzinfo=timezone.utc)

    return {
        "last_updated_at": updated_at.isoformat()
    }

# 기본 확인
@app.get("/")
def home():
    return {"message": "DANCE MAP API is running"}


@app.get("/genres")
def get_genres(db: Session = Depends(get_db)):
    return (
        db.query(Genre)
        .order_by(Genre.name.asc())
        .all()
    )

@app.post("/genres")
def create_genre(
    genre_data: GenreCreate,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    name = genre_data.name.strip()

    if not name:
        raise HTTPException(
            status_code=400,
            detail="장르 이름을 입력해 주세요."
        )

    existing = (
        db.query(Genre)
        .filter(func.lower(Genre.name) == name.lower())
        .first()
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="이미 등록된 장르입니다."
        )

    try:
        new_genre = Genre(name=name)
        db.add(new_genre)
        update_last_updated(db)
        db.commit()
        db.refresh(new_genre)

        return {
            "message": "장르가 추가되었습니다.",
            "genre": {
                "id": new_genre.id,
                "name": new_genre.name,
            }
        }

    except Exception as e:
        db.rollback()
        print("장르 추가 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="장르 추가 중 오류가 발생했습니다."
        )

@app.put("/genres/{genre_id}")
def update_genre(
    genre_id: int,
    genre_data: GenreUpdate,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    name = genre_data.name.strip()

    if not name:
        raise HTTPException(
            status_code=400,
            detail="장르 이름을 입력해 주세요."
        )

    genre = db.query(Genre).filter(
        Genre.id == genre_id
    ).first()

    if genre is None:
        raise HTTPException(
            status_code=404,
            detail="해당 장르를 찾을 수 없습니다."
        )

    existing = (
        db.query(Genre)
        .filter(
            func.lower(Genre.name) == name.lower(),
            Genre.id != genre_id
        )
        .first()
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="이미 등록된 장르입니다."
        )

    try:
        old_name = genre.name

        # 장르 이름 변경
        genre.name = name

        # 해당 장르를 사용하는 수업과 이벤트도 변경
        db.query(DanceClass).filter(
            DanceClass.genre == old_name
        ).update(
            {DanceClass.genre: name},
            synchronize_session=False
        )

        db.query(Event).filter(
            Event.genre == old_name
        ).update(
            {Event.genre: name},
            synchronize_session=False
        )

        short_term_classes = db.query(ShortTermClass).all()

        for item in short_term_classes:
            if old_name in (item.genres or []):
                item.genres = [
                    name if genre == old_name else genre
                    for genre in item.genres
                ]

        update_last_updated(db)
        db.commit()
        db.refresh(genre)

        return {
            "message": "장르 이름이 수정되었습니다.",
            "genre": {
                "id": genre.id,
                "name": genre.name,
            }
        }

    except Exception as e:
        db.rollback()
        print("장르 수정 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="장르 수정 중 오류가 발생했습니다."
        )


@app.delete("/genres/{genre_id}")
def delete_genre(
    genre_id: int,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    genre = (
        db.query(Genre)
        .filter(Genre.id == genre_id)
        .first()
    )

    if genre is None:
        raise HTTPException(
            status_code=404,
            detail="해당 장르를 찾을 수 없습니다."
        )

    try:
        deleted_name = genre.name

        # 해당 장르를 사용하는 학원 수업의 장르 값 초기화
        db.query(DanceClass).filter(
            DanceClass.genre == deleted_name
        ).update(
            {DanceClass.genre: ""},
            synchronize_session=False
        )

        # 해당 장르를 사용하는 이벤트의 장르 값 초기화
        db.query(Event).filter(
            Event.genre == deleted_name
        ).update(
            {Event.genre: ""},
            synchronize_session=False
        )

        # 해당 장르를 사용하는 단기 클래스의 장르 값 초기화
        short_term_classes = db.query(ShortTermClass).all()

        for item in short_term_classes:
            item.genres = [
                genre
                for genre in (item.genres or [])
                if genre != deleted_name
            ]

        # 장르 목록에서 삭제
        db.delete(genre)

        update_last_updated(db)
        db.commit()

        return {
            "message": "장르가 성공적으로 삭제되었습니다.",
            "deleted_id": genre_id,
            "deleted_name": deleted_name,
        }

    except Exception as e:
        db.rollback()
        print("장르 삭제 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="장르 삭제 중 오류가 발생했습니다."
        )


# 학원 전체 조회
@app.get("/academies")
def get_academies(db: Session = Depends(get_db)):
    academies = db.query(Academy).all()

    result = []

    for academy in academies:
        classes = get_academy_classes(db, academy.id)
        result.append(academy_to_dict(academy, classes))

    return result


# 학원 등록
@app.post("/academies")
def create_academy(
    academy_data: AcademyCreate,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin)
):
    try:
        new_academy = Academy(
            name=academy_data.name,
            address=academy_data.address,
            latitude=academy_data.latitude,
            longitude=academy_data.longitude,
            phone=academy_data.phone,
            website=academy_data.website,
        )

        db.add(new_academy)
        db.flush()

        new_classes = []

        for class_data in academy_data.classes:
            new_class = DanceClass(
                academy_id=new_academy.id,
                genre=class_data.genre,
                class_name=class_data.class_name,
                teacher_name=class_data.teacher_name,
                level=class_data.level,
                day_of_week=class_data.day_of_week,
                start_time=class_data.start_time,
                end_time=class_data.end_time,
                price=class_data.price,
            )

            db.add(new_class)
            new_classes.append(new_class)

        update_last_updated(db)

        db.commit()
        db.refresh(new_academy)

        for dance_class in new_classes:
            db.refresh(dance_class)

        return {
            "message": "학원이 성공적으로 등록되었습니다.",
            "academy": academy_to_dict(new_academy, new_classes),
        }

    except Exception as e:
        db.rollback()
        print("학원 등록 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="학원 등록 중 오류가 발생했습니다.",
        )


# 특정 학원 조회
@app.get("/academies/{academy_id}")
def get_academy(
    academy_id: int,
    db: Session = Depends(get_db),
):
    academy = find_academy(db, academy_id)
    classes = get_academy_classes(db, academy.id)

    return academy_to_dict(academy, classes)


# 학원 정보 수정
@app.put("/academies/{academy_id}")
def update_academy(
    academy_id: int,
    academy_data: AcademyCreate,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin)
):
    academy = find_academy(db, academy_id)

    try:
        # 학원 기본 정보 수정
        academy.name = academy_data.name
        academy.address = academy_data.address
        academy.latitude = academy_data.latitude
        academy.longitude = academy_data.longitude
        academy.phone = academy_data.phone
        academy.website = academy_data.website

        # 기존 수업 정보 삭제
        db.query(DanceClass).filter(
            DanceClass.academy_id == academy_id
        ).delete(synchronize_session=False)

        # 전달받은 수업 정보로 다시 생성
        new_classes = []

        for class_data in academy_data.classes:
            new_class = DanceClass(
                academy_id=academy_id,
                genre=class_data.genre,
                class_name=class_data.class_name,
                teacher_name=class_data.teacher_name,
                level=class_data.level,
                day_of_week=class_data.day_of_week,
                start_time=class_data.start_time,
                end_time=class_data.end_time,
                price=class_data.price,
            )

            db.add(new_class)
            new_classes.append(new_class)

        update_last_updated(db)
        
        db.commit()
        db.refresh(academy)

        for dance_class in new_classes:
            db.refresh(dance_class)

        return {
            "message": "학원 정보가 성공적으로 수정되었습니다.",
            "academy": academy_to_dict(academy, new_classes),
        }

    except Exception as e:
        db.rollback()
        print("학원 수정 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="학원 수정 중 오류가 발생했습니다.",
        )


# 학원 삭제
@app.delete("/academies/{academy_id}")
def delete_academy(
    academy_id: int,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin)
):
    academy = find_academy(db, academy_id)

    try:
        # 해당 학원의 수업 정보 먼저 삭제
        db.query(DanceClass).filter(
            DanceClass.academy_id == academy_id
        ).delete(synchronize_session=False)

        # 학원 삭제
        db.delete(academy)

        update_last_updated(db)
        db.commit()

        return {
            "message": "학원이 성공적으로 삭제되었습니다.",
            "deleted_id": academy_id,
        }

    except Exception as e:
        db.rollback()
        print("학원 삭제 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="학원 삭제 중 오류가 발생했습니다.",
        )

# 이벤트 전체 조회
@app.get("/events")
def get_events(
    category: Optional[Literal["BATTLE", "PERFORMANCE", "ETC"]] = None,
    genre: Optional[str] = None,
    db: Session = Depends(get_db),
):
    now = datetime.now()
    today = now.date()
    current_time = now.time()

    query = db.query(Event)

    # 종료되지 않은 이벤트만 조회
    query = query.filter(
        or_(
            # 미래 날짜의 이벤트
            Event.event_date > today,

            # 오늘 개최되는 이벤트 중 아직 종료되지 않은 이벤트
            and_(
                Event.event_date == today,
                or_(
                    # 종료 시간이 있으면 종료 시간 기준
                    Event.end_time > current_time,

                    # 종료 시간이 없으면 시작 시간 기준
                    and_(
                        Event.end_time.is_(None),
                        Event.start_time > current_time,
                    ),

                    # 시작 시간과 종료 시간이 모두 없으면
                    # 당일 자정까지 표시
                    and_(
                        Event.end_time.is_(None),
                        Event.start_time.is_(None),
                    ),
                ),
            ),
        )
    )

    if category:
        query = query.filter(Event.category == category)

    if genre:
        query = query.filter(Event.genre == genre)

    events = (
        query
        .order_by(Event.event_date.asc(), Event.start_time.asc())
        .all()
    )

    return [event_to_dict(event) for event in events]

# 관리자 이벤트 전체 조회
@app.get("/admin/events")
def get_all_events(
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    events = (
        db.query(Event)
        .order_by(Event.event_date.desc(), Event.start_time.desc())
        .all()
    )

    return [event_to_dict(event) for event in events]

# 단기 클래스 전체 조회 (일반 사용자)
@app.get("/short-term-classes")
def get_short_term_classes(
    genre: Optional[str] = None,
    db: Session = Depends(get_db),
):
    today = date.today()

    query = db.query(ShortTermClass)

    # 종료일이 오늘 이후인 클래스만 조회
    query = query.filter(
        ShortTermClass.end_date >= today
    )

    # 장르 필터
    if genre:
        classes = query.order_by(
            ShortTermClass.start_date.asc(),
            ShortTermClass.start_time.asc()
        ).all()

        return [
            short_term_class_to_dict(item)
            for item in classes
            if genre in (item.genres or [])
        ]

    classes = (
        query
        .order_by(
            ShortTermClass.start_date.asc(),
            ShortTermClass.start_time.asc()
        )
        .all()
    )

    return [
        short_term_class_to_dict(item)
        for item in classes
    ]

# 단기 클래스 전체 조회 (관리자)
@app.get("/admin/short-term-classes")
def get_all_short_term_classes(
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    classes = (
        db.query(ShortTermClass)
        .order_by(
            ShortTermClass.start_date.desc(),
            ShortTermClass.start_time.desc()
        )
        .all()
    )

    return [
        short_term_class_to_dict(item)
        for item in classes
    ]

# 이벤트 등록
@app.post("/events")
def create_event(
    event_data: EventCreate,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    try:
        new_event = Event(
            category=event_data.category,
            genre=event_data.genre,
            title=event_data.title,
            address=event_data.address,
            latitude=event_data.latitude,
            longitude=event_data.longitude,
            event_date=event_data.event_date,
            start_time=event_data.start_time,
            end_time=event_data.end_time,
            registration_url=event_data.registration_url,
            description=event_data.description,
        )

        db.add(new_event)

        update_last_updated(db)
        db.commit()
        db.refresh(new_event)

        return {
            "message": "이벤트가 성공적으로 등록되었습니다.",
            "event": event_to_dict(new_event),
        }

    except Exception as e:
        db.rollback()
        print("이벤트 등록 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="이벤트 등록 중 오류가 발생했습니다.",
        )


# 단기 클래스 등록
@app.post("/short-term-classes")
def create_short_term_class(
    class_data: ShortTermClassCreate,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    try:
        new_class = ShortTermClass(
            title=class_data.title,
            genres=class_data.genres,  # genre → genres
            address=class_data.address,
            latitude=class_data.latitude,
            longitude=class_data.longitude,
            start_date=class_data.start_date,
            end_date=class_data.end_date,
            start_time=class_data.start_time,
            end_time=class_data.end_time,
            registration_url=class_data.registration_url,
            description=class_data.description,
        )

        db.add(new_class)

        update_last_updated(db)
        db.commit()
        db.refresh(new_class)

        return {
            "message": "단기 클래스가 성공적으로 등록되었습니다.",
            "short_term_class": short_term_class_to_dict(new_class),
        }

    except Exception as e:
        db.rollback()
        print("단기 클래스 등록 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="단기 클래스 등록 중 오류가 발생했습니다.",
        )
    
# 특정 이벤트 조회
@app.get("/events/{event_id}")
def get_event(
    event_id: int,
    db: Session = Depends(get_db),
):
    event = find_event(db, event_id)
    return event_to_dict(event)


# 특정 단기 클래스 조회
@app.get("/short-term-classes/{class_id}")
def get_short_term_class(
    class_id: int,
    db: Session = Depends(get_db),
):
    short_term_class = (
        db.query(ShortTermClass)
        .filter(ShortTermClass.id == class_id)
        .first()
    )

    if short_term_class is None:
        raise HTTPException(
            status_code=404,
            detail="해당 단기 클래스를 찾을 수 없습니다.",
        )

    return short_term_class_to_dict(short_term_class)

# 이벤트 수정
@app.put("/events/{event_id}")
def update_event(
    event_id: int,
    event_data: EventCreate,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    event = find_event(db, event_id)

    try:
        event.category = event_data.category
        event.genre = event_data.genre
        event.title = event_data.title
        event.address = event_data.address
        event.latitude = event_data.latitude
        event.longitude = event_data.longitude
        event.event_date = event_data.event_date
        event.start_time = event_data.start_time
        event.end_time = event_data.end_time
        event.registration_url = event_data.registration_url
        event.description = event_data.description

        update_last_updated(db)
        db.commit()
        db.refresh(event)

        return {
            "message": "이벤트 정보가 성공적으로 수정되었습니다.",
            "event": event_to_dict(event),
        }

    except Exception as e:
        db.rollback()
        print("이벤트 수정 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="이벤트 수정 중 오류가 발생했습니다.",
        )


# 단기 클래스 수정
@app.put("/short-term-classes/{class_id}")
def update_short_term_class(
    class_id: int,
    class_data: ShortTermClassCreate,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    short_term_class = (
        db.query(ShortTermClass)
        .filter(ShortTermClass.id == class_id)
        .first()
    )

    if short_term_class is None:
        raise HTTPException(
            status_code=404,
            detail="해당 단기 클래스를 찾을 수 없습니다.",
        )

    try:
        short_term_class.title = class_data.title
        short_term_class.genres = class_data.genres
        short_term_class.address = class_data.address
        short_term_class.latitude = class_data.latitude
        short_term_class.longitude = class_data.longitude
        short_term_class.start_date = class_data.start_date
        short_term_class.end_date = class_data.end_date
        short_term_class.start_time = class_data.start_time
        short_term_class.end_time = class_data.end_time
        short_term_class.registration_url = class_data.registration_url
        short_term_class.description = class_data.description

        update_last_updated(db)
        db.commit()
        db.refresh(short_term_class)

        return {
            "message": "단기 클래스 정보가 성공적으로 수정되었습니다.",
            "short_term_class": short_term_class_to_dict(short_term_class),
        }

    except Exception as e:
        db.rollback()
        print("단기 클래스 수정 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="단기 클래스 수정 중 오류가 발생했습니다.",
        )

# 단기 클래스 삭제
@app.delete("/short-term-classes/{class_id}")
def delete_short_term_class(
    class_id: int,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    short_term_class = (
        db.query(ShortTermClass)
        .filter(ShortTermClass.id == class_id)
        .first()
    )

    if short_term_class is None:
        raise HTTPException(
            status_code=404,
            detail="해당 단기 클래스를 찾을 수 없습니다.",
        )

    try:
        db.delete(short_term_class)

        update_last_updated(db)
        db.commit()

        return {
            "message": "단기 클래스가 성공적으로 삭제되었습니다.",
            "deleted_id": class_id,
        }

    except Exception as e:
        db.rollback()
        print("단기 클래스 삭제 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="단기 클래스 삭제 중 오류가 발생했습니다.",
        )

# 이벤트 삭제
@app.delete("/events/{event_id}")
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_admin: str = Depends(get_current_admin),
):
    event = find_event(db, event_id)

    try:
        db.delete(event)

        update_last_updated(db)
        db.commit()

        return {
            "message": "이벤트가 성공적으로 삭제되었습니다.",
            "deleted_id": event_id,
        }

    except Exception as e:
        db.rollback()
        print("이벤트 삭제 오류:", e)

        raise HTTPException(
            status_code=500,
            detail="이벤트 삭제 중 오류가 발생했습니다.",
        )

@app.post("/admin/login")
def admin_login(login_data: AdminLoginRequest):
    if not authenticate_admin(
        login_data.username,
        login_data.password
    ):
        raise HTTPException(
            status_code=401,
            detail="아이디 또는 비밀번호가 올바르지 않습니다."
        )

    token = create_access_token(login_data.username)

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_EXPIRE_MINUTES * 60
    }


@app.get("/admin/me")
def check_admin(current_admin: str = Depends(get_current_admin)):
    return {
        "authenticated": True,
        "username": current_admin
    }

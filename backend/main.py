
from typing import List, Optional, Literal
from decimal import Decimal
from datetime import time

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import Academy, DanceClass, Genre

from auth import (
    authenticate_admin,
    create_access_token,
    get_current_admin,
    ACCESS_TOKEN_EXPIRE_MINUTES,
)


app = FastAPI(title="DANCE MAP API")


# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://192.168.0.25:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# 수업 등록 및 수정 요청 형식
class DanceClassCreate(BaseModel):
    genre: str = Field(min_length=1, max_length=50)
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
                level=class_data.level,
                day_of_week=class_data.day_of_week,
                start_time=class_data.start_time,
                end_time=class_data.end_time,
                price=class_data.price,
            )

            db.add(new_class)
            new_classes.append(new_class)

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
                level=class_data.level,
                day_of_week=class_data.day_of_week,
                start_time=class_data.start_time,
                end_time=class_data.end_time,
                price=class_data.price,
            )

            db.add(new_class)
            new_classes.append(new_class)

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

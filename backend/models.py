from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Text,
    Numeric,
    Integer,
    SmallInteger,
    Time,
    Date,
    ForeignKey,
    DateTime,
    func,
    JSON,
)

from database import Base


class Academy(Base):
    __tablename__ = "academies"

    id = Column(BigInteger, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    address = Column(Text, nullable=False)
    latitude = Column(Numeric(10, 7), nullable=False)
    longitude = Column(Numeric(10, 7), nullable=False)
    phone = Column(String(30))
    website = Column(Text)
    created_at = Column(DateTime, server_default=func.now())


class DanceClass(Base):
    __tablename__ = "classes"

    id = Column(BigInteger, primary_key=True, index=True)

    academy_id = Column(
        BigInteger,
        ForeignKey("academies.id", ondelete="CASCADE"),
        nullable=False
    )

    genre = Column(String(50), nullable=False)
    # 수업 이름 및 선생님 이름
    class_name = Column(String(100), nullable=True)
    teacher_name = Column(String(50), nullable=True)

    level = Column(String(30), nullable=False)
    day_of_week = Column(SmallInteger)
    start_time = Column(Time)
    end_time = Column(Time)
    price = Column(Integer)

class Genre(Base):
    __tablename__ = "genres"

    id = Column(BigInteger, primary_key=True, index=True)
    name = Column(String(50), nullable=False, unique=True)
    created_at = Column(DateTime, server_default=func.now())


class ShortTermClass(Base):
    __tablename__ = "short_term_classes"

    id = Column(BigInteger, primary_key=True, index=True)
    title = Column(String(150), nullable=False)
    genres = Column(JSON, nullable=False, default=list)

    address = Column(Text, nullable=True)
    latitude = Column(Numeric(10, 7), nullable=True)
    longitude = Column(Numeric(10, 7), nullable=True)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    start_time = Column(Time, nullable=True)
    end_time = Column(Time, nullable=True)
    registration_url = Column(Text, nullable=True)
    description = Column(Text, nullable=True)

    created_at = Column(DateTime, server_default=func.now())

class Event(Base):
    __tablename__ = "events"

    id = Column(BigInteger, primary_key=True, index=True)

    # BATTLE, PERFORMANCE, ETC
    category = Column(String(20), nullable=False)

    # 스트릿댄스 장르
    genre = Column(String(50), nullable=False)

    # 이벤트 이름
    title = Column(String(150), nullable=False)

    # 장소 정보
    address = Column(Text, nullable=False)
    latitude = Column(Numeric(10, 7), nullable=False)
    longitude = Column(Numeric(10, 7), nullable=False)

    # 개최 날짜 및 시간
    event_date = Column(Date, nullable=False)
    start_time = Column(Time)
    end_time = Column(Time)

    #참가 링크
    registration_url = Column(Text, nullable=True)

    # 상세 설명
    description = Column(Text)

    created_at = Column(DateTime, server_default=func.now())

class DataMetadata(Base):
    __tablename__ = "data_metadata"

    id = Column(Integer, primary_key=True, default=1)

    last_updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )
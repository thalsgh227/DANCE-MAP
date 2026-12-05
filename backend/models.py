from sqlalchemy import (
    Column,
    BigInteger,
    String,
    Text,
    Numeric,
    Integer,
    SmallInteger,
    Time,
    ForeignKey,
    DateTime,
    func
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
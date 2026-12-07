import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base

# database.py와 같은 폴더의 .env 파일을 명시적으로 로드
BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"

load_dotenv(ENV_PATH)

DATABASE_URL = os.getenv("DATABASE_URL")

# 환경변수가 없으면 원인을 명확하게 출력
if not DATABASE_URL:
    raise ValueError(
        f"DATABASE_URL을 찾을 수 없습니다. "
        f".env 파일 위치를 확인하세요: {ENV_PATH}"
    )

engine = create_engine(
    DATABASE_URL,
    echo=True
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()


def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()

def update_database_schema():
    with engine.begin() as conn:
        conn.execute(text("""
            ALTER TABLE classes
            ADD COLUMN IF NOT EXISTS class_name VARCHAR(100)
        """))

        conn.execute(text("""
            ALTER TABLE classes
            ADD COLUMN IF NOT EXISTS teacher_name VARCHAR(50)
        """))

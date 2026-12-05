
import os
from pathlib import Path
from datetime import datetime, timedelta, timezone
from secrets import compare_digest

import jwt
from dotenv import load_dotenv
from pwdlib import PasswordHash

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials


# .env 파일 로드
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

ADMIN_USERNAME = os.getenv("ADMIN_USERNAME")
ADMIN_PASSWORD_HASH = os.getenv("ADMIN_PASSWORD_HASH")
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")

ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
)

ALGORITHM = "HS256"

password_hasher = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)


def authenticate_admin(username: str, password: str) -> bool:
    """관리자 아이디와 비밀번호 검증"""

    if not ADMIN_USERNAME or not ADMIN_PASSWORD_HASH:
        raise HTTPException(
            status_code=503,
            detail="관리자 계정 설정이 완료되지 않았습니다."
        )

    username_valid = compare_digest(username, ADMIN_USERNAME)

    try:
        password_valid = password_hasher.verify(
            password,
            ADMIN_PASSWORD_HASH
        )
    except Exception:
        password_valid = False

    return username_valid and password_valid


def create_access_token(username: str) -> str:
    """JWT 액세스 토큰 생성"""

    if not JWT_SECRET_KEY:
        raise HTTPException(
            status_code=503,
            detail="JWT 비밀키가 설정되지 않았습니다."
        )

    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": username,
        "exp": expires_at
    }

    return jwt.encode(
        payload,
        JWT_SECRET_KEY,
        algorithm=ALGORITHM
    )


def get_current_admin(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme)
):
    """JWT를 검증하고 관리자 권한 확인"""

    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="로그인이 필요하거나 인증이 만료되었습니다.",
        headers={"WWW-Authenticate": "Bearer"}
    )

    if credentials is None:
        raise unauthorized

    if not JWT_SECRET_KEY or not ADMIN_USERNAME:
        raise HTTPException(
            status_code=503,
            detail="관리자 인증 설정을 확인해 주세요."
        )

    try:
        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        username = payload.get("sub")

        if not username or not compare_digest(username, ADMIN_USERNAME):
            raise unauthorized

        return username

    except jwt.InvalidTokenError:
        raise unauthorized

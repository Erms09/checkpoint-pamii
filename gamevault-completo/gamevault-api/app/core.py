import datetime as dt
import bcrypt, jwt
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "sqlite:///./gamevault.db"
    secret_key: str = "dev-only-change-me"
    rawg_key: str = ""
    serpapi_key: str = ""
    access_token_minutes: int = 10080
    cors_origins: str = "*"


S = Settings()
engine = create_engine(
    S.database_url,
    connect_args={"check_same_thread": False} if S.database_url.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _pw(p: str) -> bytes:
    return p.encode()[:72]  # limite do bcrypt


def hash_password(p: str) -> str:
    return bcrypt.hashpw(_pw(p), bcrypt.gensalt()).decode()


def verify_password(p: str, hashed: str) -> bool:
    return bcrypt.checkpw(_pw(p), hashed.encode())


def create_token(user_id: int) -> str:
    exp = dt.datetime.now(dt.timezone.utc) + dt.timedelta(minutes=S.access_token_minutes)
    return jwt.encode({"sub": str(user_id), "exp": exp}, S.secret_key, algorithm="HS256")


def decode_token(token: str) -> int | None:
    try:
        return int(jwt.decode(token, S.secret_key, algorithms=["HS256"])["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None

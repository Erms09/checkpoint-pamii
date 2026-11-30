import datetime as dt
from typing import Literal
from pydantic import BaseModel, EmailStr, Field

Status = Literal["playing", "backlog", "completed", "platinum", "wishlist"]


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=50, pattern=r"^[\w.-]+$")
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    username: str
    email: str


class AddIn(BaseModel):
    rawg_id: int
    status: Status = "backlog"
    owned_platform: str | None = None


class UpdateIn(BaseModel):
    status: Status | None = None
    rating: int | None = Field(None, ge=0, le=10)
    play_time_hours: float | None = Field(None, ge=0, le=100000)
    owned_platform: str | None = None


class LoanIn(BaseModel):
    rawg_id: int
    borrower_name: str = Field(min_length=1, max_length=100)
    due_date: dt.date | None = None


class SyncGame(BaseModel):
    rawg_id: int
    title: str = Field(max_length=300)
    cover_url: str | None = Field(None, max_length=1000)
    platforms: list[str] = Field(default_factory=list, max_length=20)
    status: Status = "backlog"
    rating: int = Field(0, ge=0, le=10)
    play_time_hours: float = Field(0, ge=0, le=100000)
    owned_platform: str | None = Field(None, max_length=50)


class SyncIn(BaseModel):
    games: list[SyncGame] = Field(max_length=2000)

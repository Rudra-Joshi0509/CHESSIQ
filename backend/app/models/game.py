import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class Game(Base):
    __tablename__ = "games"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    client_token: Mapped[str] = mapped_column(String(128), index=True, nullable=False)

    white_player: Mapped[str] = mapped_column(String(120), default="White")
    black_player: Mapped[str] = mapped_column(String(120), default="Black")
    white_elo: Mapped[int | None] = mapped_column(Integer, nullable=True)
    black_elo: Mapped[int | None] = mapped_column(Integer, nullable=True)
    event: Mapped[str] = mapped_column(String(200), default="Casual Game")
    site: Mapped[str] = mapped_column(String(200), default="?")
    date: Mapped[str] = mapped_column(String(32), default="????.??.??")
    result: Mapped[str] = mapped_column(String(16), default="*")

    pgn_text: Mapped[str] = mapped_column(Text, nullable=False)
    has_clock_data: Mapped[bool] = mapped_column(Boolean, default=False)
    total_plies: Mapped[int] = mapped_column(Integer, default=0)

    status: Mapped[str] = mapped_column(String(32), default="pending", index=True)
    progress: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    analysis_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    fairplay_json: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    analyzed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

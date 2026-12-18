from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.core.security import get_client_token
from app.database.session import get_db
from app.models.game import Game
from app.schemas.game import (
    GameImportResponse,
    GameSummary,
    PgnPasteRequest,
)
from app.services.job_queue import _to_game_summary
from app.services.pgn_service import parse_pgn_game

router = APIRouter(prefix="/api/games", tags=["games"])
settings = get_settings()


def _save_parsed_game(
    db: Session,
    client_token: str,
    metadata: dict,
    normalized_pgn: str,
) -> Game:
    game = Game(
        client_token=client_token,
        white_player=metadata["white_player"],
        black_player=metadata["black_player"],
        white_elo=metadata["white_elo"],
        black_elo=metadata["black_elo"],
        event=metadata["event"],
        site=metadata["site"],
        date=metadata["date"],
        result=metadata["result"],
        pgn_text=normalized_pgn,
        has_clock_data=metadata["has_clock_data"],
        total_plies=metadata["total_plies"],
        status="pending",
        progress=0,
    )
    db.add(game)
    db.commit()
    db.refresh(game)
    return game


@router.post("/paste", response_model=GameImportResponse)
@limiter.limit("30/minute")
def import_pgn_paste(
    request: Request,
    payload: PgnPasteRequest,
    db: Session = Depends(get_db),
    client_token: str = Depends(get_client_token),
):
    try:
        metadata, moves, normalized_pgn = parse_pgn_game(
            payload.pgn, max_plies=settings.MAX_GAME_PLIES
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    game = _save_parsed_game(db, client_token, metadata, normalized_pgn)
    return GameImportResponse(
        game=_to_game_summary(game),
        moves=moves,
        pgn_text=normalized_pgn,
    )


@router.post("/upload", response_model=GameImportResponse)
@limiter.limit("20/minute")
async def import_pgn_upload(
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    client_token: str = Depends(get_client_token),
):
    filename = (file.filename or "").lower()
    if not filename.endswith(".pgn"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .pgn files are supported.",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) > settings.MAX_PGN_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"PGN file exceeds maximum size of {settings.MAX_PGN_BYTES // 1024} KB.",
        )

    try:
        pgn_text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        pgn_text = raw_bytes.decode("latin-1", errors="replace")

    try:
        metadata, moves, normalized_pgn = parse_pgn_game(
            pgn_text, max_plies=settings.MAX_GAME_PLIES
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    game = _save_parsed_game(db, client_token, metadata, normalized_pgn)
    return GameImportResponse(
        game=_to_game_summary(game),
        moves=moves,
        pgn_text=normalized_pgn,
    )


@router.get("/history", response_model=List[GameSummary])
def list_game_history(
    db: Session = Depends(get_db),
    client_token: str = Depends(get_client_token),
):
    games = (
        db.query(Game)
        .filter(Game.client_token == client_token)
        .order_by(Game.created_at.desc())
        .limit(50)
        .all()
    )
    return [_to_game_summary(g) for g in games]


@router.get("/{game_id}", response_model=GameImportResponse)
def get_game_details(
    game_id: str,
    db: Session = Depends(get_db),
    client_token: str = Depends(get_client_token),
):
    game = (
        db.query(Game)
        .filter(Game.id == game_id, Game.client_token == client_token)
        .first()
    )
    if not game:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game not found.",
        )
    _, moves, normalized_pgn = parse_pgn_game(
        game.pgn_text, max_plies=settings.MAX_GAME_PLIES
    )
    return GameImportResponse(
        game=_to_game_summary(game),
        moves=moves,
        pgn_text=normalized_pgn,
    )


@router.delete("/{game_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_game(
    game_id: str,
    db: Session = Depends(get_db),
    client_token: str = Depends(get_client_token),
):
    game = (
        db.query(Game)
        .filter(Game.id == game_id, Game.client_token == client_token)
        .first()
    )
    if not game:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game not found.",
        )
    db.delete(game)
    db.commit()
    return None

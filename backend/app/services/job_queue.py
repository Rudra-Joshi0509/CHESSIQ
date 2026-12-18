import asyncio
from datetime import datetime, timezone
from typing import Dict

from app.analysis.engine import run_stockfish_analysis
from app.core.config import get_settings
from app.database.session import SessionLocal
from app.fairplay.analyzer import generate_fairplay_report
from app.models.game import Game
from app.schemas.game import GameSummary
from app.services.pgn_service import parse_pgn_game

settings = get_settings()
_engine_semaphore = asyncio.Semaphore(settings.MAX_CONCURRENT_ENGINES)
_active_tasks: Dict[str, asyncio.Task] = {}


def _to_game_summary(game: Game) -> GameSummary:
    return GameSummary(
        id=game.id,
        white_player=game.white_player,
        black_player=game.black_player,
        white_elo=game.white_elo,
        black_elo=game.black_elo,
        event=game.event,
        site=game.site,
        date=game.date,
        result=game.result,
        total_plies=game.total_plies,
        has_clock_data=game.has_clock_data,
        status=game.status,
        progress=game.progress,
        created_at=game.created_at,
        analyzed_at=game.analyzed_at,
    )


def _update_progress(game_id: str, pct: int) -> None:
    db = SessionLocal()
    try:
        game = db.query(Game).filter(Game.id == game_id).first()
        if game:
            game.progress = pct
            db.commit()
    finally:
        db.close()


async def _run_analysis_job(game_id: str) -> None:
    async with _engine_semaphore:
        db = SessionLocal()
        try:
            game = db.query(Game).filter(Game.id == game_id).first()
            if not game:
                return
            game.status = "analyzing"
            game.progress = 2
            game.error_message = None
            db.commit()

            summary = _to_game_summary(game)
            _, parsed_moves, _ = parse_pgn_game(
                game.pgn_text, max_plies=settings.MAX_GAME_PLIES
            )

            analysis_result = await asyncio.to_thread(
                run_stockfish_analysis,
                summary,
                parsed_moves,
                settings,
                lambda pct: _update_progress(game_id, pct),
            )

            fairplay_report = generate_fairplay_report(analysis_result)

            game = db.query(Game).filter(Game.id == game_id).first()
            if game:
                game.analysis_json = analysis_result.model_dump_json()
                game.fairplay_json = fairplay_report.model_dump_json()
                game.status = "completed"
                game.progress = 100
                game.analyzed_at = datetime.now(timezone.utc)
                db.commit()
        except Exception as exc:
            game = db.query(Game).filter(Game.id == game_id).first()
            if game:
                game.status = "failed"
                game.error_message = str(exc)
                db.commit()
        finally:
            db.close()
            _active_tasks.pop(game_id, None)


def enqueue_analysis(game_id: str) -> None:
    if game_id in _active_tasks and not _active_tasks[game_id].done():
        return
    task = asyncio.create_task(_run_analysis_job(game_id))
    _active_tasks[game_id] = task

import json

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.rate_limit import limiter
from app.core.security import get_client_token
from app.database.session import get_db
from app.models.game import Game
from app.schemas.game import AnalysisStatusResponse, GameAnalysisResponse
from app.services.job_queue import enqueue_analysis

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


class StartAnalysisRequest(BaseModel):
    game_id: str


@router.post("/start", response_model=AnalysisStatusResponse, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("15/minute")
async def start_analysis(
    request: Request,
    payload: StartAnalysisRequest,
    db: Session = Depends(get_db),
    client_token: str = Depends(get_client_token),
):
    game = (
        db.query(Game)
        .filter(Game.id == payload.game_id, Game.client_token == client_token)
        .first()
    )
    if not game:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Game not found.",
        )

    if game.status == "completed" and game.analysis_json:
        return AnalysisStatusResponse(
            game_id=game.id,
            status=game.status,
            progress=100,
        )

    if game.status not in {"queued", "analyzing"}:
        game.status = "queued"
        game.progress = 0
        game.error_message = None
        db.commit()

    enqueue_analysis(game.id)
    return AnalysisStatusResponse(
        game_id=game.id,
        status=game.status,
        progress=game.progress,
    )


@router.get("/{game_id}/status", response_model=AnalysisStatusResponse)
def get_analysis_status(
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
    return AnalysisStatusResponse(
        game_id=game.id,
        status=game.status,
        progress=game.progress,
        error_message=game.error_message,
    )


@router.get("/{game_id}", response_model=GameAnalysisResponse)
def get_analysis_result(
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
    if game.status != "completed" or not game.analysis_json:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Analysis is not complete (current status: {game.status}).",
        )
    return GameAnalysisResponse.model_validate(json.loads(game.analysis_json))

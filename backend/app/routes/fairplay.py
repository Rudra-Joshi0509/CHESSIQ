import json

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_client_token
from app.database.session import get_db
from app.models.game import Game
from app.schemas.game import FairPlayReportResponse

router = APIRouter(prefix="/api/fairplay", tags=["fairplay"])


@router.get("/{game_id}", response_model=FairPlayReportResponse)
def get_fairplay_report(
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
    if game.status != "completed" or not game.fairplay_json:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Fair-play report is not ready (analysis status: {game.status}).",
        )
    return FairPlayReportResponse.model_validate(json.loads(game.fairplay_json))

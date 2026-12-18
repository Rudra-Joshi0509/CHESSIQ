from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class PgnPasteRequest(BaseModel):
    pgn: str = Field(..., min_length=1, max_length=2_097_152)


class ParsedMoveInfo(BaseModel):
    ply: int
    move_number: int
    color: Literal["white", "black"]
    san: str
    uci: str
    fen_before: str
    fen_after: str
    clock_seconds: Optional[float] = None


class GameSummary(BaseModel):
    id: str
    white_player: str
    black_player: str
    white_elo: Optional[int] = None
    black_elo: Optional[int] = None
    event: str
    site: str
    date: str
    result: str
    total_plies: int
    has_clock_data: bool
    status: str
    progress: int
    created_at: datetime
    analyzed_at: Optional[datetime] = None


class GameImportResponse(BaseModel):
    game: GameSummary
    moves: List[ParsedMoveInfo]
    pgn_text: str


class AnalysisStatusResponse(BaseModel):
    game_id: str
    status: str
    progress: int
    error_message: Optional[str] = None


MoveClassification = Literal[
    "Best",
    "Excellent",
    "Good",
    "Inaccuracy",
    "Mistake",
    "Blunder",
    "Book/Forced",
]


class AnalyzedMove(BaseModel):
    ply: int
    move_number: int
    color: Literal["white", "black"]
    san: str
    uci: str
    fen_before: str
    fen_after: str
    eval_before_cp: int
    eval_after_cp: int
    eval_before_display: str
    eval_after_display: str
    best_move_uci: str
    best_move_san: str
    pv_san: List[str]
    centipawn_loss: int
    classification: MoveClassification
    clock_seconds: Optional[float] = None
    is_forced: bool = False
    is_critical: bool = False
    second_best_gap_cp: Optional[int] = None
    explanation: str


class PlayerAnalysisStats(BaseModel):
    accuracy_percent: float
    acpl: float
    median_cpl: float
    best_count: int
    excellent_count: int
    good_count: int
    inaccuracy_count: int
    mistake_count: int
    blunder_count: int


class GameAnalysisResponse(BaseModel):
    game: GameSummary
    moves: List[AnalyzedMove]
    white_stats: PlayerAnalysisStats
    black_stats: PlayerAnalysisStats
    engine_name: str
    depth_limit: int


class FlaggedMove(BaseModel):
    ply: int
    move_number: int
    color: Literal["white", "black"]
    fen: str
    played_san: str
    best_san: str
    eval_diff_cp: int
    reason: str


class PlayerFairPlayProfile(BaseModel):
    player_name: str
    color: Literal["white", "black"]
    elo: Optional[int] = None
    review_priority_score: int
    concern_level: Literal[
        "Low concern", "Moderate concern", "Elevated concern", "High concern"
    ]
    non_forced_moves_evaluated: int
    top1_engine_match_rate: float
    top3_engine_match_rate: float
    acpl: float
    cpl_std_dev: float
    critical_position_acpl: Optional[float] = None
    routine_position_acpl: Optional[float] = None
    timing_status: str
    timing_note: str
    contributing_factors: List[str]
    flagged_moves: List[FlaggedMove]


class FairPlayReportResponse(BaseModel):
    game: GameSummary
    overall_review_priority_score: int
    overall_concern_level: Literal[
        "Low concern", "Moderate concern", "Elevated concern", "High concern"
    ]
    white_profile: PlayerFairPlayProfile
    black_profile: PlayerFairPlayProfile
    limitations: List[str]
    methodology_summary: str

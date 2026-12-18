import math
import statistics
from typing import List, Tuple

import chess.engine

from app.schemas.game import AnalyzedMove, MoveClassification, PlayerAnalysisStats

MATE_SCORE_BASE = 10_000


def score_to_white_cp(score: chess.engine.PovScore) -> Tuple[int, str]:
    """
    Convert a python-chess PovScore into:
    1) Bounded integer centipawns from White's perspective (+ = White better, - = Black better)
    2) Human-readable string like '+1.35', '-0.42', 'M3', '-M2'
    """
    white_score = score.white()
    if white_score.is_mate():
        mate_in = white_score.mate()
        assert mate_in is not None
        if mate_in > 0:
            cp = max(MATE_SCORE_BASE - mate_in * 10, 5000)
            return cp, f"M{mate_in}"
        else:
            cp = min(-MATE_SCORE_BASE - mate_in * 10, -5000)
            return cp, f"-M{abs(mate_in)}"

    cp = white_score.score(mate_score=MATE_SCORE_BASE)
    assert cp is not None
    pawns = cp / 100.0
    sign = "+" if cp > 0 else ""
    return int(cp), f"{sign}{pawns:.2f}"


def compute_cpl(eval_before_cp: int, eval_after_cp: int, color: str) -> int:
    """
    Calculate centipawn loss from the moving player's perspective, clamped >= 0.
    Clamped at 1000 cp so extreme mate swings don't distort ACPL into infinity.
    """
    if color == "white":
        loss = eval_before_cp - eval_after_cp
    else:
        loss = eval_after_cp - eval_before_cp
    return max(0, min(loss, 1000))


def classify_move(
    cpl: int,
    is_best: bool,
    is_forced: bool,
) -> MoveClassification:
    if is_forced:
        return "Book/Forced"
    if is_best or cpl <= 10:
        return "Best"
    if cpl <= 25:
        return "Excellent"
    if cpl <= 60:
        return "Good"
    if cpl <= 120:
        return "Inaccuracy"
    if cpl <= 250:
        return "Mistake"
    return "Blunder"


def build_move_explanation(
    classification: MoveClassification,
    played_san: str,
    best_san: str,
    cpl: int,
    is_forced: bool,
    is_critical: bool,
) -> str:
    if is_forced:
        return f"{played_san} is the only legal move available in this position."
    if classification == "Best":
        if is_critical:
            return f"{played_san} matches the engine's top choice in a sharp, critical position."
        return f"{played_san} is the engine's top recommendation."
    if classification == "Excellent":
        return f"{played_san} is nearly optimal ({cpl} cp difference vs {best_san})."
    if classification == "Good":
        return f"{played_san} is a solid practical move ({cpl} cp behind {best_san})."
    if classification == "Inaccuracy":
        return f"{played_san} concedes {cpl} cp compared to {best_san}."
    if classification == "Mistake":
        return f"{played_san} is a mistake, losing {cpl} cp; {best_san} kept the advantage/balance."
    return f"{played_san} is a serious blunder ({cpl} cp loss); {best_san} was strongly preferred."


def win_percent_from_cp(cp: int) -> float:
    """Lichess-inspired sigmoid mapping centipawns to expected win percentage [0, 100]."""
    clamped = max(-1500, min(1500, cp))
    return 50.0 + 50.0 * (2.0 / (1.0 + math.exp(-0.00368208 * clamped)) - 1.0)


def compute_player_stats(moves: List[AnalyzedMove], color: str) -> PlayerAnalysisStats:
    side_moves = [m for m in moves if m.color == color]
    if not side_moves:
        return PlayerAnalysisStats(
            accuracy_percent=0.0,
            acpl=0.0,
            median_cpl=0.0,
            best_count=0,
            excellent_count=0,
            good_count=0,
            inaccuracy_count=0,
            mistake_count=0,
            blunder_count=0,
        )

    cpls = [m.centipawn_loss for m in side_moves]
    acpl = round(statistics.mean(cpls), 1)
    median_cpl = round(statistics.median(cpls), 1)

    # Move-by-move accuracy derived from win% delta
    move_accuracies: List[float] = []
    for m in side_moves:
        before_wp = win_percent_from_cp(
            m.eval_before_cp if color == "white" else -m.eval_before_cp
        )
        after_wp = win_percent_from_cp(
            m.eval_after_cp if color == "white" else -m.eval_after_cp
        )
        wp_loss = max(0.0, before_wp - after_wp)
        acc = 103.1668 * math.exp(-0.04354 * wp_loss) - 3.1669
        move_accuracies.append(max(0.0, min(100.0, acc)))

    accuracy_percent = round(statistics.mean(move_accuracies), 1)

    counts = {
        "Best": 0,
        "Excellent": 0,
        "Good": 0,
        "Inaccuracy": 0,
        "Mistake": 0,
        "Blunder": 0,
    }
    for m in side_moves:
        if m.classification in counts:
            counts[m.classification] += 1

    return PlayerAnalysisStats(
        accuracy_percent=accuracy_percent,
        acpl=acpl,
        median_cpl=median_cpl,
        best_count=counts["Best"],
        excellent_count=counts["Excellent"],
        good_count=counts["Good"],
        inaccuracy_count=counts["Inaccuracy"],
        mistake_count=counts["Mistake"],
        blunder_count=counts["Blunder"],
    )

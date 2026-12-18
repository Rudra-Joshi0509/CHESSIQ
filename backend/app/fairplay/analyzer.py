import statistics
from typing import List, Literal, Optional, Tuple

from app.schemas.game import (
    AnalyzedMove,
    FairPlayReportResponse,
    FlaggedMove,
    GameAnalysisResponse,
    PlayerFairPlayProfile,
)

BOOK_OPENING_PLIES = 8  # Exclude first 4 full moves from fair-play statistical scoring


def _concern_level(
    score: int,
) -> Literal["Low concern", "Moderate concern", "Elevated concern", "High concern"]:
    if score < 30:
        return "Low concern"
    if score < 55:
        return "Moderate concern"
    if score < 78:
        return "Elevated concern"
    return "High concern"


def _analyze_timing_patterns(
    side_moves: List[AnalyzedMove],
) -> Tuple[str, str, Optional[float]]:
    """
    Examine [%clk] annotations if available. Never invent timing data when missing.
    Returns (status, note, optional_0_to_100_timing_anomaly_score).
    """
    clocks = [m.clock_seconds for m in side_moves if m.clock_seconds is not None]
    if len(clocks) < 8:
        return (
            "Unavailable",
            "No clock ([%clk]) annotations were present in this PGN. Timing indicators were excluded.",
            None,
        )

    # Compute time spent per move (positive deltas between consecutive clocks of the same player)
    deltas: List[float] = []
    critical_deltas: List[float] = []
    routine_deltas: List[float] = []

    prev_clk: Optional[float] = None
    for m in side_moves:
        if m.clock_seconds is None:
            prev_clk = None
            continue
        if prev_clk is not None:
            spent = prev_clk - m.clock_seconds
            # Ignore increment-boosted negative deltas or huge outliers
            if 0.0 <= spent <= 1800.0:
                deltas.append(spent)
                if m.is_critical:
                    critical_deltas.append(spent)
                else:
                    routine_deltas.append(spent)
        prev_clk = m.clock_seconds

    if len(deltas) < 6:
        return (
            "Insufficient",
            "Too few consecutive clock timestamps to evaluate timing consistency.",
            None,
        )

    mean_t = statistics.mean(deltas)
    std_t = statistics.stdev(deltas) if len(deltas) > 1 else 0.0
    cv = std_t / mean_t if mean_t > 0.5 else 1.0

    # Unusually robotic pacing (very low coefficient of variation) on critical vs routine moves
    timing_score = 0.0
    notes: List[str] = [
        f"Average recorded time per move: {mean_t:.1f}s (std dev {std_t:.1f}s)."
    ]

    if cv < 0.35 and mean_t >= 3.0:
        timing_score += 45.0
        notes.append(
            "Move times show low variance across positions (uniform pacing)."
        )

    if critical_deltas and routine_deltas:
        crit_mean = statistics.mean(critical_deltas)
        rout_mean = statistics.mean(routine_deltas)
        notes.append(
            f"Critical positions averaged {crit_mean:.1f}s vs {rout_mean:.1f}s on routine moves."
        )
        if rout_mean > 2.0 and crit_mean <= rout_mean * 0.9:
            timing_score += 30.0

    return "Analyzed", " ".join(notes), min(100.0, timing_score)


def _evaluate_player(
    moves: List[AnalyzedMove],
    color: Literal["white", "black"],
    player_name: str,
    elo: Optional[int],
) -> PlayerFairPlayProfile:
    side_moves = [m for m in moves if m.color == color]
    # Filter out opening book plies and forced 1-legal-move positions
    eval_moves = [
        m
        for m in side_moves
        if m.ply > BOOK_OPENING_PLIES and not m.is_forced
    ]

    if not eval_moves:
        return PlayerFairPlayProfile(
            player_name=player_name,
            color=color,
            elo=elo,
            review_priority_score=0,
            concern_level="Low concern",
            non_forced_moves_evaluated=0,
            top1_engine_match_rate=0.0,
            top3_engine_match_rate=0.0,
            acpl=0.0,
            cpl_std_dev=0.0,
            critical_position_acpl=None,
            routine_position_acpl=None,
            timing_status="Unavailable",
            timing_note="Not enough non-forced moves beyond opening theory to evaluate.",
            contributing_factors=[
                "Insufficient non-forced moves outside opening theory."
            ],
            flagged_moves=[],
        )

    n = len(eval_moves)
    top1_hits = sum(1 for m in eval_moves if m.uci == m.best_move_uci)
    top3_hits = sum(1 for m in eval_moves if m.centipawn_loss <= 15)

    top1_rate = round((top1_hits / n) * 100.0, 1)
    top3_rate = round((top3_hits / n) * 100.0, 1)

    cpls = [m.centipawn_loss for m in eval_moves]
    acpl = round(statistics.mean(cpls), 1)
    cpl_std = round(statistics.stdev(cpls), 1) if n > 1 else 0.0

    critical_moves = [m for m in eval_moves if m.is_critical]
    routine_moves = [m for m in eval_moves if not m.is_critical]

    crit_acpl = (
        round(statistics.mean(m.centipawn_loss for m in critical_moves), 1)
        if critical_moves
        else None
    )
    rout_acpl = (
        round(statistics.mean(m.centipawn_loss for m in routine_moves), 1)
        if routine_moves
        else None
    )

    timing_status, timing_note, timing_score = _analyze_timing_patterns(side_moves)

    # --- Normalized Sub-Indicators (each 0..100) ---
    # 1. Non-forced Top-1 & Top-3 engine agreement
    # Typical strong human Top-1 on non-forced moves is ~40-58%; >65% warrants closer review.
    agreement_raw = max(0.0, (top1_rate - 42.0) * 1.8) + max(0.0, (top3_rate - 65.0) * 1.1)
    agreement_score = min(100.0, agreement_raw)

    # 2. Low ACPL & low variance (unusual consistency)
    acpl_component = max(0.0, (28.0 - acpl) * 2.8)
    consistency_component = max(0.0, (35.0 - cpl_std) * 1.5) if acpl < 25 else 0.0
    precision_score = min(100.0, acpl_component * 0.65 + consistency_component * 0.35)

    # 3. Critical position accuracy vs routine position accuracy
    critical_score = 0.0
    if crit_acpl is not None and len(critical_moves) >= 3:
        critical_score = min(100.0, max(0.0, (25.0 - crit_acpl) * 3.2))
        if rout_acpl is not None and crit_acpl < rout_acpl and crit_acpl < 15.0:
            critical_score = min(100.0, critical_score + 15.0)

    # Combine weighted signals (re-normalize if timing unavailable)
    if timing_score is not None:
        raw_score = (
            0.40 * agreement_score
            + 0.30 * precision_score
            + 0.20 * critical_score
            + 0.10 * timing_score
        )
    else:
        raw_score = (
            0.45 * agreement_score
            + 0.33 * precision_score
            + 0.22 * critical_score
        )

    # Sample-size guardrail: short games (< 15 non-forced moves) cannot produce high review scores
    if n < 10:
        raw_score *= 0.45
    elif n < 18:
        raw_score *= 0.72

    # Elo context adjustment: higher-rated players naturally play closer to engine lines
    if elo is not None and elo >= 2400:
        raw_score *= 0.80
    elif elo is not None and elo >= 2100:
        raw_score *= 0.90

    final_score = int(round(max(0.0, min(100.0, raw_score))))
    concern = _concern_level(final_score)

    # Build transparent contributing factors
    factors: List[str] = []
    if n < 15:
        factors.append(
            f"Small sample size ({n} non-forced moves after opening) limits statistical reliability."
        )
    if top1_rate >= 62.0:
        factors.append(
            f"High non-forced Top-1 engine match rate ({top1_rate}%)."
        )
    if acpl <= 18.0:
        factors.append(
            f"Very low average centipawn loss ({acpl} cp) with std dev {cpl_std} cp."
        )
    if crit_acpl is not None and crit_acpl <= 15.0 and len(critical_moves) >= 3:
        factors.append(
            f"High precision in critical/sharp positions ({crit_acpl} cp ACPL across {len(critical_moves)} critical moves)."
        )
    if timing_score is not None and timing_score >= 40.0:
        factors.append("Uniform move-time pacing detected in available [%clk] timestamps.")
    if not factors:
        factors.append(
            "Observed accuracy, variance, and critical-position metrics fall within typical human ranges."
        )

    # Identify individual moves worthy of human review
    flagged_moves: List[FlaggedMove] = []
    for m in eval_moves:
        if m.is_critical and m.uci == m.best_move_uci and (m.second_best_gap_cp or 0) >= 120:
            flagged_moves.append(
                FlaggedMove(
                    ply=m.ply,
                    move_number=m.move_number,
                    color=m.color,
                    fen=m.fen_before,
                    played_san=m.san,
                    best_san=m.best_move_san,
                    eval_diff_cp=m.second_best_gap_cp or 0,
                    reason=(
                        f"Found the only top engine move in a sharp position "
                        f"(next best alternative was {m.second_best_gap_cp} cp worse)."
                    ),
                )
            )
        elif m.centipawn_loss >= 150:
            flagged_moves.append(
                FlaggedMove(
                    ply=m.ply,
                    move_number=m.move_number,
                    color=m.color,
                    fen=m.fen_before,
                    played_san=m.san,
                    best_san=m.best_move_san,
                    eval_diff_cp=m.centipawn_loss,
                    reason=(
                        f"Large accuracy drop ({m.centipawn_loss} cp loss vs {m.best_move_san}), "
                        "creating a sharp contrast if surrounded by near-zero CPL moves."
                    ),
                )
            )

    return PlayerFairPlayProfile(
        player_name=player_name,
        color=color,
        elo=elo,
        review_priority_score=final_score,
        concern_level=concern,
        non_forced_moves_evaluated=n,
        top1_engine_match_rate=top1_rate,
        top3_engine_match_rate=top3_rate,
        acpl=acpl,
        cpl_std_dev=cpl_std,
        critical_position_acpl=crit_acpl,
        routine_position_acpl=rout_acpl,
        timing_status=timing_status,
        timing_note=timing_note,
        contributing_factors=factors,
        flagged_moves=flagged_moves[:12],
    )


def generate_fairplay_report(analysis: GameAnalysisResponse) -> FairPlayReportResponse:
    game = analysis.game
    white_profile = _evaluate_player(
        analysis.moves, "white", game.white_player, game.white_elo
    )
    black_profile = _evaluate_player(
        analysis.moves, "black", game.black_player, game.black_elo
    )

    overall_score = max(
        white_profile.review_priority_score,
        black_profile.review_priority_score,
    )
    overall_concern = _concern_level(overall_score)

    limitations = [
        "The Review-Priority Score (0–100) is a statistical triage indicator for human review, NOT a probability of cheating.",
        "High engine agreement or low centipawn loss in a single game does not prove external assistance; strong players and well-prepared openings naturally achieve high accuracy.",
        "Single-game samples have wide statistical variance compared to multi-game tournament portfolios.",
        (
            "Timing analysis was skipped because [%clk] annotations were absent from the PGN."
            if not game.has_clock_data
            else "Timing analysis relies solely on PGN [%clk] timestamps and does not capture network latency or tournament conditions."
        ),
        "Engine evaluations reflect bounded Stockfish depth/time settings rather than exhaustive infinite-depth search.",
    ]

    methodology = (
        "CHESSIQ excludes opening theory (first 8 plies) and forced single-move positions, "
        "then evaluates non-forced Top-1/Top-3 engine agreement, centipawn-loss mean and variance, "
        "critical-position precision (positions with >=80 cp gap to the second-best move), and "
        "optional [%clk] pacing patterns."
    )

    return FairPlayReportResponse(
        game=game,
        overall_review_priority_score=overall_score,
        overall_concern_level=overall_concern,
        white_profile=white_profile,
        black_profile=black_profile,
        limitations=limitations,
        methodology_summary=methodology,
    )

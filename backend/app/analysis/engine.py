import os
from typing import Callable, List, Optional

import chess
import chess.engine

from app.analysis.classifier import (
    build_move_explanation,
    classify_move,
    compute_cpl,
    compute_player_stats,
    score_to_white_cp,
)
from app.core.config import Settings
from app.schemas.game import AnalyzedMove, GameAnalysisResponse, GameSummary, ParsedMoveInfo


def _format_pv_san(board: chess.Board, pv_moves: List[chess.Move], limit: int = 5) -> List[str]:
    temp = board.copy()
    sans: List[str] = []
    for mv in pv_moves[:limit]:
        if mv not in temp.legal_moves:
            break
        sans.append(temp.san(mv))
        temp.push(mv)
    return sans


def run_stockfish_analysis(
    game_summary: GameSummary,
    parsed_moves: List[ParsedMoveInfo],
    settings: Settings,
    progress_callback: Optional[Callable[[int], None]] = None,
) -> GameAnalysisResponse:
    """
    Synchronously analyze all moves of a game using Stockfish via python-chess.
    Designed to be executed inside a worker thread.
    """
    sf_path = settings.resolved_stockfish_path
    if not os.path.exists(sf_path):
        raise FileNotFoundError(
            f"Stockfish binary not found at '{sf_path}'. "
            "Check STOCKFISH_PATH in backend/.env."
        )

    limit = chess.engine.Limit(
        time=settings.ENGINE_TIME_PER_MOVE,
        depth=settings.ENGINE_DEPTH_LIMIT,
    )

    analyzed_moves: List[AnalyzedMove] = []
    total = len(parsed_moves)

    engine = chess.engine.SimpleEngine.popen_uci(sf_path)
    try:
        engine.configure(
            {
                "Threads": settings.ENGINE_THREADS,
                "Hash": settings.ENGINE_HASH_MB,
            }
        )
        engine_name = engine.id.get("name", "Stockfish")

        # Cache previous post-move evaluation to avoid duplicate work where possible,
        # while still querying MultiPV=3 before each move for best-move & critical detection.
        for idx, pm in enumerate(parsed_moves):
            board_before = chess.Board(pm.fen_before)
            legal_count = board_before.legal_moves.count()
            is_forced = legal_count <= 1

            infos = engine.analyse(board_before, limit, multipv=3)
            if not isinstance(infos, list):
                infos = [infos]

            top_info = infos[0]
            eval_before_cp, eval_before_display = score_to_white_cp(top_info["score"])

            pv_moves = top_info.get("pv", [])
            best_move = pv_moves[0] if pv_moves else chess.Move.from_uci(pm.uci)
            best_move_uci = best_move.uci()
            best_move_san = board_before.san(best_move)
            pv_san = _format_pv_san(board_before, pv_moves, limit=5)

            # Determine gap between 1st and 2nd best engine moves
            second_best_gap_cp: Optional[int] = None
            is_critical = False
            if len(infos) >= 2 and not is_forced:
                cp1, _ = score_to_white_cp(infos[0]["score"])
                cp2, _ = score_to_white_cp(infos[1]["score"])
                gap = abs(cp1 - cp2)
                second_best_gap_cp = gap
                # A position is sharp/critical when there is a meaningful punishment (>= 80 cp)
                # for missing the top move, yet the position isn't already completely decided.
                if gap >= 80 and abs(eval_before_cp) < 500:
                    is_critical = True

            # Evaluate position after played move
            board_after = chess.Board(pm.fen_after)
            if board_after.is_game_over():
                outcome = board_after.outcome()
                if outcome and outcome.winner == chess.WHITE:
                    eval_after_cp, eval_after_display = 10_000, "M0"
                elif outcome and outcome.winner == chess.BLACK:
                    eval_after_cp, eval_after_display = -10_000, "-M0"
                else:
                    eval_after_cp, eval_after_display = 0, "0.00"
            elif pm.uci == best_move_uci:
                # Played move is top engine choice: use top_info eval (no loss)
                eval_after_cp, eval_after_display = eval_before_cp, eval_before_display
            else:
                after_info = engine.analyse(board_after, limit)
                eval_after_cp, eval_after_display = score_to_white_cp(after_info["score"])

            is_best = pm.uci == best_move_uci
            cpl = 0 if is_best else compute_cpl(eval_before_cp, eval_after_cp, pm.color)
            classification = classify_move(cpl=cpl, is_best=is_best, is_forced=is_forced)
            explanation = build_move_explanation(
                classification=classification,
                played_san=pm.san,
                best_san=best_move_san,
                cpl=cpl,
                is_forced=is_forced,
                is_critical=is_critical,
            )

            analyzed_moves.append(
                AnalyzedMove(
                    ply=pm.ply,
                    move_number=pm.move_number,
                    color=pm.color,
                    san=pm.san,
                    uci=pm.uci,
                    fen_before=pm.fen_before,
                    fen_after=pm.fen_after,
                    eval_before_cp=eval_before_cp,
                    eval_after_cp=eval_after_cp,
                    eval_before_display=eval_before_display,
                    eval_after_display=eval_after_display,
                    best_move_uci=best_move_uci,
                    best_move_san=best_move_san,
                    pv_san=pv_san,
                    centipawn_loss=cpl,
                    classification=classification,
                    clock_seconds=pm.clock_seconds,
                    is_forced=is_forced,
                    is_critical=is_critical,
                    second_best_gap_cp=second_best_gap_cp,
                    explanation=explanation,
                )
            )

            if progress_callback and total > 0:
                pct = int(((idx + 1) / total) * 95)
                progress_callback(pct)
    finally:
        engine.quit()

    white_stats = compute_player_stats(analyzed_moves, "white")
    black_stats = compute_player_stats(analyzed_moves, "black")

    return GameAnalysisResponse(
        game=game_summary,
        moves=analyzed_moves,
        white_stats=white_stats,
        black_stats=black_stats,
        engine_name=engine_name,
        depth_limit=settings.ENGINE_DEPTH_LIMIT,
    )

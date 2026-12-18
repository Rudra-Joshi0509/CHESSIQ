import io
import re
from typing import List, Optional, Tuple

import chess
import chess.pgn

from app.schemas.game import ParsedMoveInfo

_CLK_RE = re.compile(r"\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]")
_CLK_SHORT_RE = re.compile(r"\[%clk\s+(\d+):(\d+(?:\.\d+)?)\]")


def parse_clock_seconds(comment: str) -> Optional[float]:
    if not comment:
        return None
    m = _CLK_RE.search(comment)
    if m:
        h, mins, secs = int(m.group(1)), int(m.group(2)), float(m.group(3))
        return round(h * 3600 + mins * 60 + secs, 2)
    m2 = _CLK_SHORT_RE.search(comment)
    if m2:
        mins, secs = int(m2.group(1)), float(m2.group(2))
        return round(mins * 60 + secs, 2)
    return None


def _parse_elo(raw: Optional[str]) -> Optional[int]:
    if not raw:
        return None
    digits = re.sub(r"[^\d]", "", raw)
    if not digits:
        return None
    val = int(digits)
    return val if 100 <= val <= 4000 else None


def parse_pgn_game(
    pgn_text: str, max_plies: int = 300
) -> Tuple[dict, List[ParsedMoveInfo], str]:
    """
    Validate and parse a PGN string into metadata headers, move list, and normalized PGN text.
    Raises ValueError with an actionable message if the PGN is empty or invalid.
    """
    cleaned = pgn_text.strip()
    if not cleaned:
        raise ValueError("PGN input is empty. Please provide valid PGN notation.")

    pgn_io = io.StringIO(cleaned)
    game = chess.pgn.read_game(pgn_io)
    if game is None:
        raise ValueError("Could not parse PGN. Ensure the text contains valid chess moves.")

    if game.errors:
        first_err = str(game.errors[0])
        raise ValueError(f"Invalid PGN syntax or illegal move: {first_err}")

    trailing = pgn_io.read().strip()
    if trailing and not trailing.startswith("["):
        snippet = trailing[:40]
        raise ValueError(
            f"Unrecognized PGN notation near '{snippet}'. Please check your move syntax."
        )

    board = game.board()
    moves: List[ParsedMoveInfo] = []
    has_clock = False

    node = game
    ply = 0
    while node.variations:
        next_node = node.variation(0)
        move = next_node.move
        if move not in board.legal_moves:
            raise ValueError(
                f"Illegal move '{move.uci()}' encountered at ply {ply + 1}."
            )
        ply += 1
        if ply > max_plies:
            raise ValueError(
                f"Game exceeds maximum supported length of {max_plies} plies ({max_plies // 2} moves)."
            )

        color = "white" if board.turn == chess.WHITE else "black"
        move_number = board.fullmove_number
        fen_before = board.fen()
        san = board.san(move)
        board.push(move)
        fen_after = board.fen()

        clk = parse_clock_seconds(next_node.comment)
        if clk is not None:
            has_clock = True

        moves.append(
            ParsedMoveInfo(
                ply=ply,
                move_number=move_number,
                color=color,
                san=san,
                uci=move.uci(),
                fen_before=fen_before,
                fen_after=fen_after,
                clock_seconds=clk,
            )
        )
        node = next_node

    if not moves:
        raise ValueError(
            "PGN contains headers but no playable moves. Please include at least one legal move."
        )

    headers = game.headers
    metadata = {
        "white_player": headers.get("White", "White") or "White",
        "black_player": headers.get("Black", "Black") or "Black",
        "white_elo": _parse_elo(headers.get("WhiteElo")),
        "black_elo": _parse_elo(headers.get("BlackElo")),
        "event": headers.get("Event", "Casual Game") or "Casual Game",
        "site": headers.get("Site", "?") or "?",
        "date": headers.get("Date", "????.??.??") or "????.??.??",
        "result": headers.get("Result", "*") or "*",
        "has_clock_data": has_clock,
        "total_plies": len(moves),
    }

    exporter = chess.pgn.StringExporter(headers=True, variations=True, comments=True)
    normalized_pgn = game.accept(exporter)

    return metadata, moves, normalized_pgn

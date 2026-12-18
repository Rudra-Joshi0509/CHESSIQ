import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { AnalyzedMove, GameAnalysisResponse } from '../../types/chessiq';
import { CLASSIFICATION_STYLES, formatClock } from '../../utils/chessHelpers';
import { EvalBar } from './EvalBar';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface ChessAnalysisWorkspaceProps {
  analysis: GameAnalysisResponse;
  initialPly?: number;
}

export function ChessAnalysisWorkspace({
  analysis,
  initialPly = 0,
}: ChessAnalysisWorkspaceProps) {
  const [currentPly, setCurrentPly] = useState<number>(
    Math.min(Math.max(0, initialPly), analysis.moves.length)
  );
  const [flipped, setFlipped] = useState(false);

  const currentMove: AnalyzedMove | null =
    currentPly > 0 ? analysis.moves[currentPly - 1] : null;
  const nextMove: AnalyzedMove | null =
    currentPly < analysis.moves.length ? analysis.moves[currentPly] : null;

  const currentFen = currentMove ? currentMove.fen_after : START_FEN;
  const currentEvalCp = currentMove ? currentMove.eval_after_cp : 20;
  const currentEvalDisplay = currentMove ? currentMove.eval_after_display : '+0.20';

  // Show engine's best move arrow for the position currently on the board
  const bestArrows = useMemo(() => {
    if (!nextMove || nextMove.best_move_uci.length < 4) return [];
    const from = nextMove.best_move_uci.slice(0, 2) as Square;
    const to = nextMove.best_move_uci.slice(2, 4) as Square;
    return [[from, to, 'rgba(16, 185, 129, 0.78)']] as [Square, Square, string][];
  }, [nextMove]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentPly((p) => Math.min(analysis.moves.length, p + 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setCurrentPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setCurrentPly(analysis.moves.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [analysis.moves.length]);

  const moveRows = useMemo(() => {
    const rows: {
      moveNumber: number;
      white?: AnalyzedMove;
      black?: AnalyzedMove;
    }[] = [];
    for (const m of analysis.moves) {
      if (m.color === 'white') {
        rows.push({ moveNumber: m.move_number, white: m });
      } else {
        const last = rows[rows.length - 1];
        if (last && last.moveNumber === m.move_number && !last.black) {
          last.black = m;
        } else {
          rows.push({ moveNumber: m.move_number, black: m });
        }
      }
    }
    return rows;
  }, [analysis.moves]);

  const chartData = useMemo(
    () =>
      analysis.moves.map((m) => ({
        ply: m.ply,
        label: `${m.move_number}${m.color === 'white' ? '.' : '...'} ${m.san}`,
        evalPawns: Number(
          Math.max(-10, Math.min(10, m.eval_after_cp / 100)).toFixed(2)
        ),
      })),
    [analysis.moves]
  );

  const { game, white_stats, black_stats } = analysis;

  return (
    <div className="space-y-6">
      {/* Header summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#111822] p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{game.event}</span>
            <span>•</span>
            <span>{game.date}</span>
            <span>•</span>
            <span className="font-mono text-slate-300">{game.result}</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">
            {game.white_player}
            {game.white_elo ? ` (${game.white_elo})` : ''} vs {game.black_player}
            {game.black_elo ? ` (${game.black_elo})` : ''}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
            <Cpu className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>
              {analysis.engine_name} • Depth {analysis.depth_limit} • {game.total_plies} plies
            </span>
          </p>
        </div>

        <Link
          to={`/fairplay/${game.id}`}
          className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/20"
        >
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <span>Open Fair-Play Report</span>
        </Link>
      </div>

      {/* Main Board + Move List & Engine Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: EvalBar + Chessboard + Navigation */}
        <div className="space-y-4 lg:col-span-6">
          <div className="flex items-stretch gap-3 rounded-2xl border border-slate-800 bg-[#111822] p-4">
            <EvalBar
              evalCp={currentEvalCp}
              evalDisplay={currentEvalDisplay}
              flipped={flipped}
            />
            <div className="w-full max-w-[520px]">
              <Chessboard
                id="chessiq-analysis-board"
                position={currentFen}
                boardOrientation={flipped ? 'black' : 'white'}
                arePiecesDraggable={false}
                customArrows={bestArrows}
                customDarkSquareStyle={{ backgroundColor: '#334155' }}
                customLightSquareStyle={{ backgroundColor: '#cbd5e1' }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#111822] px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPly(0)}
                disabled={currentPly === 0}
                aria-label="First position"
                className="rounded-lg border border-slate-800 bg-[#0b0f14] p-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronFirst className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPly((p) => Math.max(0, p - 1))}
                disabled={currentPly === 0}
                aria-label="Previous move"
                className="rounded-lg border border-slate-800 bg-[#0b0f14] p-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrentPly((p) => Math.min(analysis.moves.length, p + 1))
                }
                disabled={currentPly === analysis.moves.length}
                aria-label="Next move"
                className="rounded-lg border border-slate-800 bg-[#0b0f14] p-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPly(analysis.moves.length)}
                disabled={currentPly === analysis.moves.length}
                aria-label="Last move"
                className="rounded-lg border border-slate-800 bg-[#0b0f14] p-2 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLast className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <span className="font-mono text-xs text-slate-400">
              Ply {currentPly} / {analysis.moves.length}
            </span>

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b0f14] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Flip Board
            </button>
          </div>
        </div>

        {/* Right: Engine Insight + Move List */}
        <div className="flex flex-col gap-4 lg:col-span-6">
          {/* Selected Move / Engine Card */}
          <div className="rounded-2xl border border-slate-800 bg-[#111822] p-5">
            {currentMove ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-lg font-bold text-white">
                      {currentMove.move_number}
                      {currentMove.color === 'white' ? '.' : '...'} {currentMove.san}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        CLASSIFICATION_STYLES[currentMove.classification].badge
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          CLASSIFICATION_STYLES[currentMove.classification].dot
                        }`}
                      />
                      {currentMove.classification}
                    </span>
                    {currentMove.is_critical && (
                      <span className="rounded-full border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 text-xs font-medium text-purple-300">
                        Critical
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs text-slate-400">
                    CPL: <strong className="text-slate-200">{currentMove.centipawn_loss}</strong>
                  </span>
                </div>

                <p className="text-sm text-slate-300">{currentMove.explanation}</p>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#0b0f14] p-3 text-xs sm:grid-cols-4">
                  <div>
                    <span className="block text-slate-500">Eval Before</span>
                    <span className="font-mono font-semibold text-slate-200">
                      {currentMove.eval_before_display}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Eval After</span>
                    <span className="font-mono font-semibold text-slate-200">
                      {currentMove.eval_after_display}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Best Move</span>
                    <span className="font-mono font-semibold text-emerald-400">
                      {currentMove.best_move_san}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Clock</span>
                    <span className="font-mono font-semibold text-slate-200">
                      {formatClock(currentMove.clock_seconds)}
                    </span>
                  </div>
                </div>

                {currentMove.pv_san.length > 0 && (
                  <div className="text-xs text-slate-400">
                    <span className="font-medium text-slate-300">Engine Line: </span>
                    <span className="font-mono text-emerald-300/90">
                      {currentMove.pv_san.join(' ')}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-white">Starting Position</h2>
                <p className="text-sm text-slate-400">
                  Use the navigation buttons, keyboard arrows, or click any move below to inspect Stockfish evaluations.
                </p>
              </div>
            )}
          </div>

          {/* Move History Grid */}
          <div className="flex-1 rounded-2xl border border-slate-800 bg-[#111822] p-4">
            <h2 className="mb-3 text-sm font-semibold text-white">Move History</h2>
            <div className="max-h-[340px] overflow-y-auto pr-1">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[#111822] text-slate-400">
                  <tr>
                    <th scope="col" className="w-10 py-1.5 font-medium">#</th>
                    <th scope="col" className="py-1.5 font-medium">White</th>
                    <th scope="col" className="py-1.5 font-medium">Black</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {moveRows.map((row) => (
                    <tr key={row.moveNumber}>
                      <td className="py-1 text-slate-500">{row.moveNumber}.</td>
                      <td className="py-1 pr-2">
                        {row.white && (
                          <button
                            type="button"
                            onClick={() => setCurrentPly(row.white!.ply)}
                            className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left transition ${
                              currentPly === row.white.ply
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'text-slate-200 hover:bg-slate-800/70'
                            }`}
                          >
                            <span>{row.white.san}</span>
                            <span
                              className={`h-2 w-2 rounded-full ${
                                CLASSIFICATION_STYLES[row.white.classification].dot
                              }`}
                              title={row.white.classification}
                            />
                          </button>
                        )}
                      </td>
                      <td className="py-1">
                        {row.black && (
                          <button
                            type="button"
                            onClick={() => setCurrentPly(row.black!.ply)}
                            className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left transition ${
                              currentPly === row.black.ply
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'text-slate-200 hover:bg-slate-800/70'
                            }`}
                          >
                            <span>{row.black.san}</span>
                            <span
                              className={`h-2 w-2 rounded-full ${
                                CLASSIFICATION_STYLES[row.black.classification].dot
                              }`}
                              title={row.black.classification}
                            />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Evaluation Chart + Player Accuracy Cards */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-[#111822] p-5 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-white">
            Advantage Trajectory (White Perspective, Pawns)
          </h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                onClick={(state) => {
                  const idx = state?.activeTooltipIndex;
                  if (typeof idx === 'number' && chartData[idx]) {
                    setCurrentPly(chartData[idx].ply);
                  }
                }}
              >
                <XAxis dataKey="ply" stroke="#64748b" fontSize={11} />
                <YAxis domain={[-10, 10]} stroke="#64748b" fontSize={11} />
                <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="evalPawns"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
          {[
            { label: game.white_player, side: 'White', stats: white_stats },
            { label: game.black_player, side: 'Black', stats: black_stats },
          ].map(({ label, side, stats }) => (
            <div
              key={side}
              className="rounded-2xl border border-slate-800 bg-[#111822] p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {side}
                </span>
                <span className="font-mono text-lg font-bold text-emerald-400">
                  {stats.accuracy_percent}%
                </span>
              </div>
              <p className="truncate text-sm font-semibold text-white">{label}</p>
              <p className="mt-1 font-mono text-xs text-slate-400">
                ACPL: {stats.acpl} • Median: {stats.median_cpl}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-center font-mono text-[11px]">
                <div className="rounded-lg bg-[#0b0f14] p-1.5 text-emerald-300">
                  Best {stats.best_count}
                </div>
                <div className="rounded-lg bg-[#0b0f14] p-1.5 text-amber-300">
                  Inacc {stats.inaccuracy_count}
                </div>
                <div className="rounded-lg bg-[#0b0f14] p-1.5 text-rose-300">
                  Blund {stats.blunder_count}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

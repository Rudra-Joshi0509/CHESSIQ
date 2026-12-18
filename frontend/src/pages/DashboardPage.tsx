import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cpu, History, ShieldAlert } from 'lucide-react';
import { GameImportPanel } from '../components/import/GameImportPanel';
import { api } from '../services/api';
import type { GameSummary } from '../types/chessiq';

export function DashboardPage() {
  const [recentGames, setRecentGames] = useState<GameSummary[]>([]);

  useEffect(() => {
    api
      .getHistory()
      .then((list) => setRecentGames(list.slice(0, 4)))
      .catch(() => setRecentGames([]));
  }, []);

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-800 bg-[#111822] p-6 sm:p-8 lg:flex-row lg:items-center">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stockfish MultiPV Engine + Fair-Play Triage</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Precision Chess Analysis &amp; Transparent Fair-Play Investigation
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Import PGN files or paste game notation directly. Inspect move-by-move Stockfish evaluations, centipawn loss, critical positions, and normalized review-priority indicators.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/fairplay"
            className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/20"
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>Fair-Play Checker</span>
          </Link>
          <Link
            to="/history"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            <History className="h-4 w-4" aria-hidden="true" />
            <span>History</span>
          </Link>
        </div>
      </section>

      <GameImportPanel />

      <section className="rounded-2xl border border-slate-800 bg-[#111822] p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Recent Analyses</h2>
          <Link
            to="/history"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {recentGames.length === 0 ? (
          <p className="rounded-xl border border-slate-800/80 bg-[#0b0f14] p-4 text-sm text-slate-400">
            No analyzed games in this browser session yet. Import a PGN above to begin.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {recentGames.map((g) => (
              <Link
                key={g.id}
                to={`/analyze/${g.id}`}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0b0f14] p-4 transition hover:border-emerald-500/40"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {g.white_player} vs {g.black_player}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {g.event} • {g.total_plies} plies • {g.result}
                  </p>
                </div>
                <span className="ml-3 shrink-0 rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                  {g.status}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

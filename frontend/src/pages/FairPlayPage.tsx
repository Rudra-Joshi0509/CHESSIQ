import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import { FairPlayReportView } from '../components/fairplay/FairPlayReportView';
import { api } from '../services/api';
import type { FairPlayReportResponse, GameSummary } from '../types/chessiq';

export function FairPlayPage() {
  const { gameId } = useParams<{ gameId: string }>();
  const [report, setReport] = useState<FairPlayReportResponse | null>(null);
  const [games, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    if (!gameId) {
      api
        .getHistory()
        .then((list) => setGames(list.filter((g) => g.status === 'completed')))
        .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load games.'))
        .finally(() => setLoading(false));
      return;
    }

    api
      .getFairPlayReport(gameId)
      .then((res) => setReport(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Report unavailable.'))
      .finally(() => setLoading(false));
  }, [gameId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-400" aria-hidden="true" />
        Loading Fair-Play Investigation…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-200">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
          <div>
            <h1 className="text-lg font-semibold">Fair-Play Report Unavailable</h1>
            <p className="mt-1 text-sm">{error}</p>
            <Link
              to="/"
              className="mt-4 inline-block rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
            >
              Import a Game
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!gameId) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-800 bg-[#111822] p-6">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-6 w-6 text-amber-400" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-white">Fair-Play Checker</h1>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Select an analyzed game below to inspect its normalized Review-Priority Indicator (0–100), non-forced engine agreement, centipawn-loss consistency, and flagged positions.
          </p>
        </div>

        {games.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111822] p-6 text-sm text-slate-400">
            No completed analyses found yet.{' '}
            <Link to="/" className="font-medium text-emerald-400 hover:underline">
              Import and analyze a game first
            </Link>
            .
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {games.map((g) => (
              <Link
                key={g.id}
                to={`/fairplay/${g.id}`}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#111822] p-4 transition hover:border-amber-500/40"
              >
                <div>
                  <p className="font-semibold text-white">
                    {g.white_player} vs {g.black_player}
                  </p>
                  <p className="text-xs text-slate-400">
                    {g.event} • {g.date} • {g.total_plies} plies
                  </p>
                </div>
                <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                  Open Report
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return report ? <FairPlayReportView report={report} /> : null;
}

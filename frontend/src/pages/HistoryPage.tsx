import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Loader2, ShieldAlert, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import type { GameSummary } from '../types/chessiq';

export function HistoryPage() {
  const [games, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<GameSummary | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const loadGames = () => {
    setLoading(true);
    api
      .getHistory()
      .then(setGames)
      .catch(() => setGames([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadGames();
  }, []);

  const openConfirmDelete = (game: GameSummary) => {
    setPendingDelete(game);
    dialogRef.current?.showModal();
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await api.deleteGame(pendingDelete.id);
      setGames((prev) => prev.filter((g) => g.id !== pendingDelete.id));
    } finally {
      setPendingDelete(null);
      dialogRef.current?.close();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Game History</h1>
          <p className="text-sm text-slate-400">
            Saved analyses scoped to your browser session token.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          Analyze New Game
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-400" aria-hidden="true" />
          Loading saved games…
        </div>
      ) : games.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#111822] p-8 text-center text-sm text-slate-400">
          No games saved yet. Upload or paste a PGN on the Dashboard to get started.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Saved chess games"
          className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#111822]"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-800 bg-[#0b0f14] text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-3">Matchup</th>
                <th scope="col" className="px-4 py-3">Event</th>
                <th scope="col" className="px-4 py-3">Plies</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {games.map((g) => (
                <tr key={g.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-medium text-white">
                    {g.white_player} vs {g.black_player}
                    <span className="ml-2 font-mono text-xs text-slate-400">{g.result}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {g.event} • {g.date}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-300">
                    {g.total_plies}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 font-mono text-xs text-slate-300">
                      {g.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        to={`/analyze/${g.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        Analysis
                      </Link>
                      {g.status === 'completed' && (
                        <Link
                          to={`/fairplay/${g.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          Fair-Play
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => openConfirmDelete(g)}
                        aria-label={`Delete ${g.white_player} vs ${g.black_player}`}
                        className="inline-flex items-center rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="delete-dialog-title"
        className="m-auto w-full max-w-md rounded-2xl border border-slate-700 bg-[#111822] p-6 text-slate-100 shadow-2xl"
      >
        <h1 id="delete-dialog-title" className="text-lg font-semibold text-white">
          Delete Saved Game?
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          This will permanently remove{' '}
          <strong className="text-white">
            {pendingDelete?.white_player} vs {pendingDelete?.black_player}
          </strong>{' '}
          and its analysis/fair-play report.
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
          >
            Delete Game
          </button>
        </div>
      </dialog>
    </div>
  );
}

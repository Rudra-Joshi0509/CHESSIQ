import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { ChessAnalysisWorkspace } from '../components/board/ChessAnalysisWorkspace';
import { api } from '../services/api';
import type { AnalysisStatusResponse, GameAnalysisResponse } from '../types/chessiq';

export function AnalyzePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const [searchParams] = useSearchParams();
  const initialPly = Number(searchParams.get('ply') || '0') || 0;

  const [status, setStatus] = useState<AnalysisStatusResponse | null>(null);
  const [analysis, setAnalysis] = useState<GameAnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!gameId) return;
    let cancelled = false;
    let timer: number | undefined;

    const poll = async () => {
      try {
        const st = await api.getAnalysisStatus(gameId);
        if (cancelled) return;
        setStatus(st);

        if (st.status === 'completed') {
          const data = await api.getAnalysis(gameId);
          if (!cancelled) setAnalysis(data);
        } else if (st.status === 'failed') {
          setError(st.error_message || 'Stockfish analysis failed.');
        } else {
          if (st.status === 'pending') {
            await api.startAnalysis(gameId);
          }
          timer = window.setTimeout(poll, 1200);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load analysis.');
        }
      }
    };

    poll();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [gameId]);

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-200">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
          <div>
            <h1 className="text-lg font-semibold">Analysis Error</h1>
            <p className="mt-1 text-sm">{error}</p>
            <Link
              to="/"
              className="mt-4 inline-block rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!analysis) {
    const pct = status?.progress ?? 0;
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-[#111822] p-8 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-emerald-400" aria-hidden="true" />
        <h1 className="mt-4 text-xl font-semibold text-white">
          Running Stockfish Engine Analysis
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Status: <span className="font-mono text-emerald-300">{status?.status || 'queued'}</span>
        </p>
        <div
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800"
        >
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${Math.max(5, pct)}%` }}
          />
        </div>
        <p className="mt-2 font-mono text-xs text-slate-400">{pct}% complete</p>
      </div>
    );
  }

  return <ChessAnalysisWorkspace analysis={analysis} initialPly={initialPly} />;
}

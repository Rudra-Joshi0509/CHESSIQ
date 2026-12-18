import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ClipboardPaste,
  FileUp,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { api } from '../../services/api';

const SAMPLE_PGN = `[Event "Titled Tuesday Practice"]
[Site "Online"]
[Date "2025.05.12"]
[White "Carlsen_Style"]
[Black "Challenger"]
[WhiteElo "2450"]
[BlackElo "2380"]
[Result "1-0"]

1. e4 {[%clk 0:03:00]} e5 {[%clk 0:03:00]}
2. Nf3 {[%clk 0:02:58]} Nc6 {[%clk 0:02:57]}
3. Bb5 {[%clk 0:02:56]} a6 {[%clk 0:02:55]}
4. Ba4 {[%clk 0:02:54]} Nf6 {[%clk 0:02:52]}
5. O-O {[%clk 0:02:52]} Be7 {[%clk 0:02:49]}
6. Re1 {[%clk 0:02:50]} b5 {[%clk 0:02:45]}
7. Bb3 {[%clk 0:02:48]} d6 {[%clk 0:02:42]}
8. c3 {[%clk 0:02:45]} O-O {[%clk 0:02:39]}
9. h3 {[%clk 0:02:41]} Na5 {[%clk 0:02:33]}
10. Bc2 {[%clk 0:02:38]} c5 {[%clk 0:02:29]}
11. d4 {[%clk 0:02:34]} Qc7 {[%clk 0:02:22]}
12. Nbd2 {[%clk 0:02:29]} cxd4 {[%clk 0:02:16]}
13. cxd4 {[%clk 0:02:26]} Bd7 {[%clk 0:02:10]}
14. Nf1 {[%clk 0:02:21]} Rfc8 {[%clk 0:02:02]}
15. Ne3 {[%clk 0:02:17]} Nc4 {[%clk 0:01:55]}
16. Nxc4 {[%clk 0:02:11]} Qxc4 {[%clk 0:01:50]} 1-0`;

type ImportTab = 'paste' | 'upload';

export function GameImportPanel() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ImportTab>('paste');
  const [pgnText, setPgnText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyzeImported = async (gameId: string) => {
    await api.startAnalysis(gameId);
    navigate(`/analyze/${gameId}`);
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!pgnText.trim()) {
      setError('Please paste PGN notation or load the sample game first.');
      return;
    }
    setLoading(true);
    try {
      const imported = await api.pastePgn(pgnText);
      await handleAnalyzeImported(imported.game.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse PGN.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const imported = await api.uploadPgn(file);
      await handleAnalyzeImported(imported.game.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload PGN file.');
    } finally {
      setLoading(false);
    }
  };

  const tabs: { id: ImportTab; label: string; icon: typeof ClipboardPaste }[] = [
    { id: 'paste', label: 'Paste PGN', icon: ClipboardPaste },
    { id: 'upload', label: 'Upload .pgn', icon: FileUp },
  ];

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#111822] p-5 shadow-xl sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Import Chess Game</h2>
          <p className="text-sm text-slate-400">
            Analyze with Stockfish and run statistical fair-play indicators.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Game import methods"
          className="flex overflow-x-auto rounded-xl border border-slate-800 bg-[#0b0f14] p-1"
        >
          {tabs.map(({ id, label, icon: Icon }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveTab(id);
                  setError(null);
                }}
                className={`relative flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition sm:text-sm ${
                  selected
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {activeTab === 'paste' && (
        <form onSubmit={handlePasteSubmit} className="space-y-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="pgn-input" className="text-sm font-medium text-slate-200">
                PGN Notation
              </label>
              <button
                type="button"
                onClick={() => setPgnText(SAMPLE_PGN)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-emerald-300 transition hover:bg-slate-800"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Load Sample Game
              </button>
            </div>
            <textarea
              id="pgn-input"
              rows={8}
              value={pgnText}
              onChange={(e) => setPgnText(e.target.value)}
              placeholder={'[Event "Club Open"]\n[White "Player 1"]\n[Black "Player 2"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 ...'}
              className="w-full rounded-xl border border-slate-800 bg-[#0b0f14] p-3.5 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-emerald-500/60"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              Supports standard headers, comments, variations, and <code className="text-slate-300">[%clk]</code> timestamps.
            </p>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{loading ? 'Starting Analysis…' : 'Analyze Game'}</span>
            </button>
          </div>
        </form>
      )}

      {activeTab === 'upload' && (
        <div className="space-y-4">
          <label
            htmlFor="pgn-file-input"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-[#0b0f14]/60 px-6 py-12 text-center transition hover:border-emerald-500/50 hover:bg-[#0b0f14]"
          >
            <FileUp className="mb-3 h-8 w-8 text-emerald-400" aria-hidden="true" />
            <span className="text-sm font-medium text-slate-100">
              {loading ? 'Uploading & validating PGN…' : 'Click to choose a .pgn file'}
            </span>
            <span className="mt-1 text-xs text-slate-400">
              Maximum size 2 MB • Up to 150 moves (300 plies)
            </span>
            <input
              id="pgn-file-input"
              type="file"
              accept=".pgn"
              disabled={loading}
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
              className="sr-only"
            />
          </label>
        </div>
      )}
    </section>
  );
}

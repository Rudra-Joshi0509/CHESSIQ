import { clampEvalForBar } from '../../utils/chessHelpers';

interface EvalBarProps {
  evalCp: number;
  evalDisplay: string;
  flipped?: boolean;
}

export function EvalBar({ evalCp, evalDisplay, flipped = false }: EvalBarProps) {
  const whitePercent = clampEvalForBar(evalCp);
  const whiteHeight = flipped ? 100 - whitePercent : whitePercent;
  const isWhiteAdvantage = evalCp >= 0;

  return (
    <div
      className="flex h-full min-h-[280px] w-8 shrink-0 flex-col overflow-hidden rounded-lg border border-slate-700 bg-slate-900 select-none"
      aria-label={`Position evaluation ${evalDisplay}`}
    >
      <div className="relative flex-1 bg-slate-950">
        <div
          className="absolute inset-x-0 bottom-0 bg-slate-100 transition-all duration-300"
          style={{ height: `${whiteHeight}%` }}
        />
        <span
          className={`absolute inset-x-0 text-center font-mono text-[10px] font-bold ${
            isWhiteAdvantage
              ? flipped
                ? 'top-1.5 text-slate-900'
                : 'bottom-1.5 text-slate-900'
              : flipped
              ? 'bottom-1.5 text-slate-100'
              : 'top-1.5 text-slate-100'
          }`}
        >
          {evalDisplay}
        </span>
      </div>
    </div>
  );
}

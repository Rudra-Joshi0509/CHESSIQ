import type { ConcernLevel, MoveClassification } from '../types/chessiq';

export const CLASSIFICATION_STYLES: Record<
  MoveClassification,
  { badge: string; dot: string; label: string }
> = {
  Best: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: 'bg-emerald-400',
    label: 'Best',
  },
  Excellent: {
    badge: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    dot: 'bg-teal-400',
    label: 'Excellent',
  },
  Good: {
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dot: 'bg-sky-400',
    label: 'Good',
  },
  Inaccuracy: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: 'bg-amber-400',
    label: 'Inaccuracy',
  },
  Mistake: {
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    dot: 'bg-orange-400',
    label: 'Mistake',
  },
  Blunder: {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dot: 'bg-rose-400',
    label: 'Blunder',
  },
  'Book/Forced': {
    badge: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    dot: 'bg-slate-400',
    label: 'Forced',
  },
};

export const CONCERN_STYLES: Record<
  ConcernLevel,
  { badge: string; bar: string; text: string }
> = {
  'Low concern': {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    bar: 'bg-emerald-500',
    text: 'text-emerald-400',
  },
  'Moderate concern': {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    bar: 'bg-amber-500',
    text: 'text-amber-400',
  },
  'Elevated concern': {
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    bar: 'bg-orange-500',
    text: 'text-orange-400',
  },
  'High concern': {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    bar: 'bg-rose-500',
    text: 'text-rose-400',
  },
};

export function clampEvalForBar(cp: number): number {
  const clamped = Math.max(-1000, Math.min(1000, cp));
  return 50 + (clamped / 1000) * 50;
}

export function formatClock(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return '—';
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

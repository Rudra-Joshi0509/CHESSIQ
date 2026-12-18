import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Info,
  ShieldAlert,
} from 'lucide-react';
import type { FairPlayReportResponse, PlayerFairPlayProfile } from '../../types/chessiq';
import { CONCERN_STYLES } from '../../utils/chessHelpers';

interface FairPlayReportViewProps {
  report: FairPlayReportResponse;
}

function PlayerProfileCard({
  profile,
  gameId,
}: {
  profile: PlayerFairPlayProfile;
  gameId: string;
}) {
  const style = CONCERN_STYLES[profile.concern_level];

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#111822] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {profile.color}
          </span>
          <h2 className="text-lg font-bold text-white">
            {profile.player_name}
            {profile.elo ? ` (${profile.elo})` : ''}
          </h2>
        </div>

        <div className="text-right">
          <div className="font-mono text-2xl font-bold text-white">
            {profile.review_priority_score}
            <span className="text-xs font-normal text-slate-400">/100</span>
          </div>
          <span
            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
          >
            {profile.concern_level}
          </span>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full transition-all ${style.bar}`}
          style={{ width: `${profile.review_priority_score}%` }}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#0b0f14] p-3 text-xs sm:grid-cols-3">
        <div>
          <span className="block text-slate-500">Top-1 Match</span>
          <span className="font-mono font-semibold text-slate-100">
            {profile.top1_engine_match_rate}%
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Top-3 Match</span>
          <span className="font-mono font-semibold text-slate-100">
            {profile.top3_engine_match_rate}%
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Non-Forced Moves</span>
          <span className="font-mono font-semibold text-slate-100">
            {profile.non_forced_moves_evaluated}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">ACPL / StdDev</span>
          <span className="font-mono font-semibold text-slate-100">
            {profile.acpl} / {profile.cpl_std_dev}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Critical ACPL</span>
          <span className="font-mono font-semibold text-slate-100">
            {profile.critical_position_acpl ?? '—'}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Routine ACPL</span>
          <span className="font-mono font-semibold text-slate-100">
            {profile.routine_position_acpl ?? '—'}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0b0f14] p-3 text-xs">
        <div className="mb-1 flex items-center gap-1.5 font-medium text-slate-200">
          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>Timing Analysis: {profile.timing_status}</span>
        </div>
        <p className="text-slate-400">{profile.timing_note}</p>
      </div>

      <div>
        <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Contributing Factors
        </h3>
        <ul className="space-y-1 text-xs text-slate-300">
          {profile.contributing_factors.map((f, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Flagged Moves for Human Review ({profile.flagged_moves.length})
        </h3>
        {profile.flagged_moves.length === 0 ? (
          <p className="rounded-lg border border-slate-800 bg-[#0b0f14] p-3 text-xs text-slate-400">
            No individual moves stood out as statistical outliers in this game.
          </p>
        ) : (
          <div className="space-y-2">
            {profile.flagged_moves.map((fm) => (
              <div
                key={fm.ply}
                className="rounded-xl border border-slate-800 bg-[#0b0f14] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-white">
                    Move {fm.move_number}
                    {fm.color === 'white' ? '.' : '...'} {fm.played_san}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-amber-300">
                      Best: {fm.best_san} ({fm.eval_diff_cp} cp gap)
                    </span>
                    <Link
                      to={`/analyze/${gameId}?ply=${fm.ply}`}
                      className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                    >
                      Inspect
                    </Link>
                  </div>
                </div>
                <p className="mt-1 text-slate-400">{fm.reason}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function FairPlayReportView({ report }: FairPlayReportViewProps) {
  const overallStyle = CONCERN_STYLES[report.overall_concern_level];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#111822] p-5">
        <div>
          <Link
            to={`/analyze/${report.game.id}`}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Board Analysis
          </Link>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Fair-Play Investigation Report
          </h1>
          <p className="text-sm text-slate-400">
            {report.game.white_player} vs {report.game.black_player} • {report.game.event}
          </p>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-slate-800 bg-[#0b0f14] px-4 py-3">
          <ShieldAlert className={`h-7 w-7 ${overallStyle.text}`} aria-hidden="true" />
          <div>
            <div className="text-xs text-slate-400">Normalized Review-Priority</div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-2xl font-bold text-white">
                {report.overall_review_priority_score}/100
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${overallStyle.badge}`}
              >
                {report.overall_concern_level}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mandatory Responsible Interpretation Banner */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-400"
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <p className="font-semibold text-amber-200">
              Statistical Triage Indicator — Not Proof of Misconduct
            </p>
            <p className="text-xs leading-relaxed text-amber-100/90">
              {report.methodology_summary}
            </p>
          </div>
        </div>
      </div>

      {/* Side-by-side Player Profiles */}
      <div className="grid gap-6 lg:grid-cols-2">
        <PlayerProfileCard profile={report.white_profile} gameId={report.game.id} />
        <PlayerProfileCard profile={report.black_profile} gameId={report.game.id} />
      </div>

      {/* Limitations */}
      <section className="rounded-2xl border border-slate-800 bg-[#111822] p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
          <Info className="h-4 w-4 text-sky-400" aria-hidden="true" />
          Methodological Limitations &amp; Data Scope
        </h2>
        <ul className="space-y-2 text-xs text-slate-300">
          {report.limitations.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

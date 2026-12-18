export type MoveClassification =
  | 'Best'
  | 'Excellent'
  | 'Good'
  | 'Inaccuracy'
  | 'Mistake'
  | 'Blunder'
  | 'Book/Forced';

export type ConcernLevel =
  | 'Low concern'
  | 'Moderate concern'
  | 'Elevated concern'
  | 'High concern';

export interface GameSummary {
  id: string;
  white_player: string;
  black_player: string;
  white_elo: number | null;
  black_elo: number | null;
  event: string;
  site: string;
  date: string;
  result: string;
  total_plies: number;
  has_clock_data: boolean;
  status: string;
  progress: number;
  created_at: string;
  analyzed_at: string | null;
}

export interface ParsedMoveInfo {
  ply: number;
  move_number: number;
  color: 'white' | 'black';
  san: string;
  uci: string;
  fen_before: string;
  fen_after: string;
  clock_seconds: number | null;
}

export interface GameImportResponse {
  game: GameSummary;
  moves: ParsedMoveInfo[];
  pgn_text: string;
}

export interface AnalysisStatusResponse {
  game_id: string;
  status: string;
  progress: number;
  error_message?: string | null;
}

export interface AnalyzedMove {
  ply: number;
  move_number: number;
  color: 'white' | 'black';
  san: string;
  uci: string;
  fen_before: string;
  fen_after: string;
  eval_before_cp: number;
  eval_after_cp: number;
  eval_before_display: string;
  eval_after_display: string;
  best_move_uci: string;
  best_move_san: string;
  pv_san: string[];
  centipawn_loss: number;
  classification: MoveClassification;
  clock_seconds: number | null;
  is_forced: boolean;
  is_critical: boolean;
  second_best_gap_cp: number | null;
  explanation: string;
}

export interface PlayerAnalysisStats {
  accuracy_percent: number;
  acpl: number;
  median_cpl: number;
  best_count: number;
  excellent_count: number;
  good_count: number;
  inaccuracy_count: number;
  mistake_count: number;
  blunder_count: number;
}

export interface GameAnalysisResponse {
  game: GameSummary;
  moves: AnalyzedMove[];
  white_stats: PlayerAnalysisStats;
  black_stats: PlayerAnalysisStats;
  engine_name: string;
  depth_limit: number;
}

export interface FlaggedMove {
  ply: number;
  move_number: number;
  color: 'white' | 'black';
  fen: string;
  played_san: string;
  best_san: string;
  eval_diff_cp: number;
  reason: string;
}

export interface PlayerFairPlayProfile {
  player_name: string;
  color: 'white' | 'black';
  elo: number | null;
  review_priority_score: number;
  concern_level: ConcernLevel;
  non_forced_moves_evaluated: number;
  top1_engine_match_rate: number;
  top3_engine_match_rate: number;
  acpl: number;
  cpl_std_dev: number;
  critical_position_acpl: number | null;
  routine_position_acpl: number | null;
  timing_status: string;
  timing_note: string;
  contributing_factors: string[];
  flagged_moves: FlaggedMove[];
}

export interface FairPlayReportResponse {
  game: GameSummary;
  overall_review_priority_score: number;
  overall_concern_level: ConcernLevel;
  white_profile: PlayerFairPlayProfile;
  black_profile: PlayerFairPlayProfile;
  limitations: string[];
  methodology_summary: string;
}

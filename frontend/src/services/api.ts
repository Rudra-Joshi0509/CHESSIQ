import type {
  AnalysisStatusResponse,
  FairPlayReportResponse,
  GameAnalysisResponse,
  GameImportResponse,
  GameSummary,
} from '../types/chessiq';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const TOKEN_STORAGE_KEY = 'chessiq_client_token';

export function getClientToken(): string {
  let token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!token) {
    token =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `ciq_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
  return token;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Client-Token', getClientToken());

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        message = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  health: () =>
    request<{
      status: string;
      stockfish_available: boolean;
    }>('/api/health'),

  pastePgn: (pgn: string) =>
    request<GameImportResponse>('/api/games/paste', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pgn }),
    }),

  uploadPgn: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<GameImportResponse>('/api/games/upload', {
      method: 'POST',
      body: form,
    });
  },

  getHistory: () => request<GameSummary[]>('/api/games/history'),

  getGame: (gameId: string) => request<GameImportResponse>(`/api/games/${gameId}`),

  deleteGame: (gameId: string) =>
    request<void>(`/api/games/${gameId}`, { method: 'DELETE' }),

  startAnalysis: (gameId: string) =>
    request<AnalysisStatusResponse>('/api/analysis/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game_id: gameId }),
    }),

  getAnalysisStatus: (gameId: string) =>
    request<AnalysisStatusResponse>(`/api/analysis/${gameId}/status`),

  getAnalysis: (gameId: string) =>
    request<GameAnalysisResponse>(`/api/analysis/${gameId}`),

  getFairPlayReport: (gameId: string) =>
    request<FairPlayReportResponse>(`/api/fairplay/${gameId}`),
};

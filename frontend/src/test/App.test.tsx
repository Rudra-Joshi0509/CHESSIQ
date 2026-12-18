import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';
import { clampEvalForBar, formatClock } from '../utils/chessHelpers';

describe('CHESSIQ Frontend', () => {
  it('renders dashboard branding and import tabs', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [],
      })
    );

    render(<App />);
    expect(screen.getByText(/Import Chess Game/i)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Paste PGN/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Upload \.pgn/i })).toBeInTheDocument();
  });

  it('formats evaluation bar and clock helpers accurately', () => {
    expect(clampEvalForBar(0)).toBe(50);
    expect(clampEvalForBar(1000)).toBe(100);
    expect(clampEvalForBar(-1000)).toBe(0);
    expect(formatClock(null)).toBe('—');
    expect(formatClock(125)).toBe('2:05');
  });
});

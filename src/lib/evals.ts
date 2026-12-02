// Move rating maths, following Lichess's published formulas (lichess.org/page/accuracy).
import type { Line } from './uci';

/** Win chance (0-100) for the side whose score this is. */
export function winPct(l: Pick<Line, 'cp' | 'mate'>): number {
  if (l.mate !== undefined) return l.mate > 0 ? 100 : l.mate < 0 ? 0 : 50;
  const cp = Math.max(-1000, Math.min(1000, l.cp ?? 0));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Accuracy (0-100) of a move that changed the mover's win chance from before to after. */
export function moveAccuracy(before: number, after: number): number {
  const a = 103.1668 * Math.exp(-0.04354 * Math.max(0, before - after)) - 3.1669;
  return Math.max(0, Math.min(100, a));
}

export type Label = 'best' | 'only' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

/** Lichess thresholds: a drop of 0.1/0.2/0.3 in winning chances (-1..1) = 5/10/15 Win% points. */
export function labelFor(drop: number, playedBest: boolean, onlyMove: boolean): Label {
  if (playedBest) return onlyMove ? 'only' : 'best';
  if (drop >= 15) return 'blunder';
  if (drop >= 10) return 'mistake';
  if (drop >= 5) return 'inaccuracy';
  return 'good';
}

/** "Only move": the best move is far better than the second best. */
export function isOnlyMove(lines: Line[]): boolean {
  if (lines.length < 2) return false;
  return winPct(lines[0]) - winPct(lines[1]) >= 15;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const std = (xs: number[]) => { const m = mean(xs); return Math.sqrt(mean(xs.map(x => (x - m) ** 2))); };

/**
 * Game accuracy for one side, as Lichess does it: the average of a volatility-weighted mean
 * and a harmonic mean of that side's move accuracies.
 * whiteWins = White's win chance at every position (index 0 = start).
 */
export function gameAccuracy(whiteWins: number[], accs: number[], side: 'w' | 'b'): number | null {
  const n = whiteWins.length - 1;
  if (n < 2) return null;
  const win = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const weights: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = Math.max(0, Math.min(whiteWins.length - win, i - Math.floor(win / 2)));
    weights.push(Math.max(0.5, Math.min(12, std(whiteWins.slice(s, s + win)))));
  }
  const idx = [...Array(n).keys()].filter(i => (i % 2 === 0) === (side === 'w'));
  if (!idx.length) return null;
  const wSum = idx.reduce((a, i) => a + weights[i], 0);
  const weighted = idx.reduce((a, i) => a + accs[i] * weights[i], 0) / wSum;
  const harmonic = idx.length / idx.reduce((a, i) => a + 1 / Math.max(accs[i], 1), 0);
  return (weighted + harmonic) / 2;
}

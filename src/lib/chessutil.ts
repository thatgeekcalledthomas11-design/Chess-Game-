// Small chess helpers built on chess.js.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

export function material(c: Chess, side: Color): number {
  let s = 0;
  for (const row of c.board()) for (const p of row) if (p) s += p.color === side ? VALUE[p.type] : -VALUE[p.type];
  return s;
}

export function uciMove(c: Chess, uci: string) {
  return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
}

/** SAN for a UCI move in a position, or the UCI text if illegal. */
export function san(fen: string, uci: string): string {
  try { return uciMove(new Chess(fen), uci).san; } catch { return uci; }
}

/** Converts a UCI line to SAN moves (stops at the first illegal move). */
export function sanLine(fen: string, pv: string[], max = 6): string[] {
  const c = new Chess(fen); const out: string[] = [];
  for (const m of pv.slice(0, max)) { try { out.push(uciMove(c, m).san); } catch { break; } }
  return out;
}

/**
 * Material won by `side` along a line, measured at the first quiet point after at least 2 plies
 * (so a capture that is immediately recaptured counts as an even trade).
 */
export function materialGain(fen: string, pv: string[], side: Color, maxPlies = 8): number {
  const c = new Chess(fen);
  const start = material(c, side);
  let result = 0;
  for (let i = 0; i < Math.min(pv.length, maxPlies); i++) {
    try { uciMove(c, pv[i]); } catch { break; }
    result = material(c, side) - start;
    const next = pv[i + 1];
    const nextIsCapture = !!next && !!c.get(next.slice(2, 4) as Square);
    if (i >= 1 && !nextIsCapture) break;
  }
  return result;
}

/** Best material gain for `side` at any quiet point along a line (for "you could have won..."). */
export function materialGainMax(fen: string, pv: string[], side: Color, maxPlies = 10): number {
  const c = new Chess(fen);
  const start = material(c, side);
  let best = -99;
  for (let i = 0; i < Math.min(pv.length, maxPlies); i++) {
    try { uciMove(c, pv[i]); } catch { break; }
    const next = pv[i + 1];
    const quiet = !next || !c.get(next.slice(2, 4) as Square);
    // only count after the opponent has had a chance to reply (odd i = their move)
    if (quiet && i % 2 === 1) best = Math.max(best, material(c, side) - start);
  }
  return best;
}

/** The same position with the other side to move (a "null move"), or null if that is illegal. */
export function nullMoveFen(fen: string): string | null {
  const c = new Chess(fen);
  if (c.inCheck()) return null;
  const f = fen.split(' ');
  f[1] = f[1] === 'w' ? 'b' : 'w';
  f[3] = '-';
  try { const n = new Chess(f.join(' ')); return n.inCheck() ? null : n.fen(); } catch { return null; }
}

export const fenKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

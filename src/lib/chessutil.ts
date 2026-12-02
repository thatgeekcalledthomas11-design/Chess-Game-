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

export interface Tactic { kind: 'fork' | 'pin' | 'skewer'; text: string }
const DIRS: Record<string, [number, number][]> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
};
const sqName = (f: number, r: number) => 'abcdefgh'[f] + (r + 1);
const worth = (t: PieceSymbol) => (t === 'k' ? 100 : VALUE[t]);

/**
 * Does the move `uci` (played in `fen`) create a fork, pin or skewer against `victim`?
 * Fork: the moved piece attacks 2+ of the victim's pieces worth 3+ (or the king).
 * Pin/skewer: a bishop, rook or queen lines up two victim pieces on one line.
 */
export function tacticOf(fen: string, uci: string, victim: Color): Tactic | null {
  const c = new Chess(fen);
  let m;
  try { m = uciMove(c, uci); } catch { return null; }
  const to = m.to as Square, p = c.get(to)!;
  const attacker: Color = victim === 'w' ? 'b' : 'w';
  const hits: Square[] = [];
  for (const row of c.board()) for (const x of row)
    if (x && x.color === victim && (x.type === 'k' || VALUE[x.type] >= 3) && c.attackers(x.square, attacker).includes(to)) hits.push(x.square);
  if (hits.length >= 2) {
    const names = hits.map(s => { const t = c.get(s)!; return `${NAME[t.type]} on ${s}`; });
    return { kind: 'fork', text: `${m.san} forks your ${names.join(' and ')}` };
  }
  for (const [df, dr] of DIRS[p.type] ?? []) {
    let f = to.charCodeAt(0) - 97 + df, r = Number(to[1]) - 1 + dr;
    const seen: Square[] = [];
    while (f >= 0 && f < 8 && r >= 0 && r < 8 && seen.length < 2) {
      const s = sqName(f, r) as Square, x = c.get(s);
      if (x) { if (x.color !== victim) break; seen.push(s); }
      f += df; r += dr;
    }
    if (seen.length < 2) continue;
    const [front, back] = seen.map(s => c.get(s)!);
    if ((front.type === 'k' || front.type === 'q') && worth(front.type) > worth(back.type)) {
      if (worth(back.type) >= 3) return { kind: 'skewer', text: `${m.san} skewers your ${NAME[front.type]} and the ${NAME[back.type]} behind it` };
    } else if (worth(back.type) >= 5 && worth(back.type) > worth(front.type) && worth(front.type) >= 3) {
      return { kind: 'pin', text: `${m.san} pins your ${NAME[front.type]} to your ${NAME[back.type]}` };
    }
  }
  return null;
}

export type Phase = 'opening' | 'middlegame' | 'endgame';
/** Endgame when little non-pawn material is left; opening for the first 20 plies. */
export function phaseOf(fen: string, ply: number): Phase {
  let pieces = 0;
  for (const row of new Chess(fen).board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') pieces += VALUE[p.type];
  return pieces <= 26 ? 'endgame' : ply < 20 ? 'opening' : 'middlegame';
}

// The practice bot: Stockfish's top moves, picked by weighted chance so it plays like a 400-1500 player.
import { Chess } from 'chess.js';
import type { Analyser } from './engine';
import { winPct } from './evals';

export type BotLevel = number | 'max'; // 400..1500, or 'max' = full-strength Stockfish

const lerp = (lvl: number, at400: number, at1500: number) =>
  at400 + (Math.max(400, Math.min(1500, lvl)) - 400) * ((at1500 - at400) / 1100);

export interface BotState { lastBlunderPly: number }

export async function botMove(fen: string, level: BotLevel, eng: Analyser, ply: number, st: BotState, rnd = Math.random): Promise<string> {
  if (level === 'max') return (await eng.analyse(fen, { movetime: 1500 }))[0]?.uci;
  const depth = Math.round(lerp(level, 5, 12));
  const lines = await eng.analyse(fen, { depth, multipv: 5 });
  if (lines.length <= 1) return lines[0]?.uci;

  // Occasional real blunder: only after move 8, at most one per 10 moves, only in busy positions.
  const c = new Chess(fen);
  const busy = c.inCheck() || c.moves({ verbose: true }).some(m => m.captured);
  if (ply >= 16 && ply - st.lastBlunderPly >= 20 && busy && rnd() < lerp(level, 0.14, 0.01)) {
    const top = new Set(lines.map(l => l.uci));
    const others = c.moves({ verbose: true }).filter(m => !top.has(m.from + m.to + (m.promotion ?? '')));
    if (others.length) {
      st.lastBlunderPly = ply;
      const m = others[Math.floor(rnd() * others.length)];
      return m.from + m.to + (m.promotion ?? '');
    }
  }

  // Otherwise pick among the top moves; weaker levels accept bigger losses.
  const best = winPct(lines[0]);
  const temp = lerp(level, 14, 2);
  const weights = lines.map(l => Math.exp(-(best - winPct(l)) / temp));
  let r = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lines.length; i++) { r -= weights[i]; if (r <= 0) return lines[i].uci; }
  return lines[0].uci;
}

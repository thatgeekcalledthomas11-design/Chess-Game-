// Puzzle loading, picking and your puzzle rating.
import { Chess } from 'chess.js';
import { games, kv } from './db';
import { getEngine } from './engine';
import { winPct } from './evals';
import { loadSettings } from './settings';

/** rating 0 marks a puzzle from your own game: you move first (no opponent move is played first). */
export interface Puzzle { id: string; fen: string; moves: string[]; rating: number; themes: string[] }
type Row = [string, string, string, number, string];
const toPuzzle = (r: Row): Puzzle => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') });

/** Themes offered in the theme picker (Lichess theme keys). */
export const THEMES: Record<string, string> = {
  fork: 'Fork', pin: 'Pin', skewer: 'Skewer', hangingPiece: 'Hanging piece', discoveredAttack: 'Discovered attack',
  mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', backRankMate: 'Back-rank mate', trappedPiece: 'Trapped piece',
  sacrifice: 'Sacrifice', deflection: 'Deflection', attraction: 'Attraction', doubleCheck: 'Double check',
  promotion: 'Promotion', defensiveMove: 'Defence', endgame: 'Endgame', middlegame: 'Middlegame', opening: 'Opening',
};
/** One-line lesson shown after a puzzle, from its main theme. */
const IDEA: Record<string, string> = {
  fork: 'One piece attacks two targets at once.', pin: 'A piece cannot move without exposing something more valuable behind it.',
  skewer: 'A valuable piece is attacked and must move, exposing the piece behind it.', hangingPiece: 'A piece was left undefended. Always check what is loose.',
  discoveredAttack: 'Moving one piece uncovers an attack by another.', backRankMate: 'The king is trapped behind its own pawns on the back rank.',
  mateIn1: 'Look for checks first: one of them is mate.', mateIn2: 'Forcing moves (checks) leave the king no escape.',
  trappedPiece: 'The piece has no safe square to run to.', sacrifice: 'Giving material to win more, or to mate.',
  deflection: 'Lure a defender away from what it protects.', attraction: 'Drag a piece onto a bad square.',
  doubleCheck: 'Two pieces give check at once, so the king must move.', promotion: 'The pawn becomes a queen.',
  defensiveMove: 'Sometimes the best move stops their threat.',
};
export const ideaFor = (p: Puzzle) => p.themes.map(t => IDEA[t]).find(Boolean) ?? 'Checks, captures and threats: look at forcing moves first.';

const base = import.meta.env.BASE_URL + 'puzzles/';
const cache = new Map<string, Promise<Puzzle[]>>();
const load = (file: string) => {
  if (!cache.has(file)) cache.set(file, fetch(base + file).then(r => (r.ok ? r.json() : [])).then((rows: Row[]) => rows.map(toPuzzle)).catch(() => []));
  return cache.get(file)!;
};
let indexP: Promise<{ bands: Record<string, number> }> | null = null;
const index = () => (indexP ??= fetch(base + 'index.json').then(r => r.json()).catch(() => ({ bands: {} })));

export interface Stats { rating: number; n: number; themes: Record<string, { r: number; n: number }>; seen: string[]; rushBest: number }
export const loadStats = () => kv.get<Stats>('puzzleStats', { rating: 600, n: 0, themes: {}, seen: [], rushBest: 0 });

/** Picks an unseen puzzle near `rating`, optionally matching a theme (or phase). */
export async function pickPuzzle(rating: number, theme?: string, seen: string[] = []): Promise<Puzzle | null> {
  const bands = Object.keys((await index()).bands).map(Number).sort((a, b) => Math.abs(a - rating) - Math.abs(b - rating));
  const seenSet = new Set(seen);
  for (const b of bands) {
    const pool = (await load(`p${b}.json`)).filter(p => !seenSet.has(p.id) && (!theme || p.themes.includes(theme)));
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  return null;
}

export const COURSE_KEYS = ['london', 'carokann', 'slav'] as const;
export type CourseKey = (typeof COURSE_KEYS)[number];
export async function pickCoursePuzzle(k: CourseKey, rating: number, seen: string[]): Promise<Puzzle | null> {
  const s = new Set(seen);
  const all = (await load(`course-${k}.json`)).filter(p => !s.has(p.id));
  const near = all.filter(p => Math.abs(p.rating - rating) <= 250);
  const pool = near.length ? near : all;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

/** Updates your puzzle rating (Elo-style) and returns the change. */
export async function recordAttempt(p: Puzzle, solved: boolean): Promise<number> {
  const s = await loadStats();
  const k = s.n < 20 ? 40 : 24;
  const exp = 1 / (1 + 10 ** ((p.rating - s.rating) / 400));
  const delta = p.rating ? Math.round(k * ((solved ? 1 : 0) - exp)) : 0;
  s.rating = Math.max(100, s.rating + delta); s.n++;
  for (const t of p.themes.filter(t => THEMES[t])) {
    const th = (s.themes[t] ??= { r: 600, n: 0 });
    th.r = Math.max(100, Math.round(th.r + 24 * ((solved ? 1 : 0) - 1 / (1 + 10 ** ((p.rating - th.r) / 400))))); th.n++;
  }
  s.seen = [...s.seen, p.id].slice(-3000);
  await kv.set('puzzleStats', s);
  return delta;
}

// ---- Puzzles from your own mistakes (spaced repetition: solve 3 times in a row to retire) ----
interface Srs { streak: number; due: number }
const DAYS = [1, 3, 7];

export async function mistakePuzzles(): Promise<{ due: Puzzle[]; total: number }> {
  const srs = await kv.get<Record<string, Srs>>('mistakeSrs', {});
  const out: Puzzle[] = [];
  let total = 0;
  for (const g of await games.all()) for (const m of g.review?.moves ?? []) {
    if (m.color !== g.myColor || !['blunder', 'mistake'].includes(m.label) || !m.tag || m.tag === 'positional' || m.tag === 'allowed-mate') continue;
    const id = `g:${g.id}:${m.ply}`, st = srs[id];
    if (st && st.streak >= 3) continue;
    total++;
    if (!st || st.due <= Date.now()) out.push({ id, fen: m.fenBefore, moves: [m.bestUci], rating: 0, themes: [m.tag] });
  }
  return { due: out, total };
}
export async function recordMistake(id: string, solved: boolean) {
  const srs = await kv.get<Record<string, Srs>>('mistakeSrs', {});
  const st = srs[id] ?? { streak: 0, due: 0 };
  st.streak = solved ? st.streak + 1 : 0;
  st.due = Date.now() + (solved ? DAYS[Math.min(st.streak - 1, 2)] : 1) * 864e5;
  srs[id] = st;
  await kv.set('mistakeSrs', srs);
}

/** Side that solves a puzzle (the first listed move is the opponent's). */
export const solverOf = (p: Puzzle) => (p.rating === 0 ? new Chess(p.fen).turn() : new Chess(p.fen).turn() === 'w' ? 'b' : 'w');

/** Any move nearly as good as Stockfish's best (within 5 points of win chance) counts as solving. */
export async function acceptNearBest(fen: string, uci: string): Promise<boolean> {
  const eng = getEngine((await loadSettings()).engine);
  const best = winPct((await eng.analyse(fen, { depth: 12 }))[0] ?? {});
  const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  const after = c.isCheckmate() ? 100 : 100 - winPct((await eng.analyse(c.fen(), { depth: 12 }))[0] ?? {});
  return after >= best - 5;
}

// Your repertoire as a lookup table, plus spaced-repetition state for opening lines.
import { Chess, type Color } from 'chess.js';
import { COURSES, parseChapter } from '../content/openings';
import { fenKey } from './chessutil';
import { kv } from './db';

const DAYS = [1, 3, 7, 14, 30];
export interface Srs { step: number; due: number }
export const loadSrs = () => kv.get<Record<string, Srs>>('openingSrs', {});

/**
 * Practice: a clean first run marks the line learned (first review tomorrow).
 * Drill: correct = next, longer interval (1, 3, 7, 14, 30 days); a miss = back to tomorrow.
 */
export async function recordLine(id: string, solved: boolean, drill: boolean) {
  const all = await loadSrs();
  const cur = all[id];
  if (!drill) { if (!solved || cur) return; all[id] = { step: 0, due: Date.now() + DAYS[0] * 864e5 }; }
  else {
    const step = solved && cur ? Math.min(cur.step + 1, DAYS.length - 1) : 0;
    all[id] = { step, due: Date.now() + DAYS[step] * 864e5 };
  }
  await kv.set('openingSrs', all);
}
export const isDue = (s?: Srs) => !!s && s.due <= Date.now();
export async function dueCount() { const s = await loadSrs(); return Object.values(s).filter(isDue).length; }

/** position -> your moves there, for one colour, across all courses. */
let books: Partial<Record<Color, Map<string, { moves: Set<string>; course: string; san: string }>>> = {};
function book(color: Color) {
  if (books[color]) return books[color]!;
  const m = new Map<string, { moves: Set<string>; course: string; san: string }>();
  for (const course of COURSES.filter(c => c.color === color)) for (const ch of course.chapters) {
    let fen = new Chess().fen();
    for (const s of parseChapter(ch.pgn)) {
      if (fen.split(' ')[1] === color) {
        const k = fenKey(fen);
        const e = m.get(k) ?? { moves: new Set(), course: course.name, san: s.san };
        e.moves.add(s.uci); m.set(k, e);
      }
      fen = s.fenAfter;
    }
  }
  return (books[color] = m);
}

/** First move in the first 12 where you left your repertoire, if any. */
export function leftBook(startFen: string, ucis: string[], me: Color): { ply: number; course: string; bookSan: string } | null {
  const b = book(me);
  const c = new Chess(startFen);
  for (let i = 0; i < Math.min(ucis.length, 24); i++) {
    const fen = c.fen();
    const e = c.turn() === me ? b.get(fenKey(fen)) : undefined;
    if (e && !e.moves.has(ucis[i])) return { ply: i + 1, course: e.course, bookSan: e.san };
    c.move({ from: ucis[i].slice(0, 2), to: ucis[i].slice(2, 4), promotion: ucis[i][4] || 'q' });
  }
  return null;
}

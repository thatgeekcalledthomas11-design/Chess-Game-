// Everything is stored on the device in IndexedDB. Bump VERSION and add an upgrade step when the format changes.
import { openDB, type IDBPDatabase } from 'idb';
import type { Color } from 'chess.js';
import type { GameReview } from './review';
import type { Line } from './uci';

export interface Game {
  id: string; date: number; source: 'app' | 'chesscom' | 'pgn';
  white: string; black: string; myColor: Color; result: string; // '1-0' | '0-1' | '1/2-1/2' | '*'
  startFen: string; ucis: string[]; clocks?: number[]; // seconds left after each move
  timeControl?: string; url?: string; review?: GameReview;
  label?: string; jump?: Situation; // set for games started from a position
}
export type Situation = 'even' | 'winning' | 'losing' | 'any';
/** A position to start the next bot game from (set by Jump-in or an opening course). */
export interface StartFrom { fen: string; me: Color; label: string; jump?: Situation; drill?: string; level?: number | 'max' }
export type Activity = 'play' | 'review' | 'puzzles' | 'openings' | 'other';
export type DayTime = Partial<Record<Activity, number>>; // seconds

const VERSION = 1;
let dbp: Promise<IDBPDatabase> | null = null;
const db = () => (dbp ??= openDB('chess-gym', VERSION, {
  upgrade(d) {
    d.createObjectStore('games', { keyPath: 'id' });
    d.createObjectStore('evals');
    d.createObjectStore('time');
    d.createObjectStore('kv');
  },
}));

export const games = {
  all: async () => ((await (await db()).getAll('games')) as Game[]).sort((a, b) => b.date - a.date),
  get: async (id: string) => (await db()).get('games', id) as Promise<Game | undefined>,
  put: async (g: Game) => { await (await db()).put('games', g); },
  del: async (id: string) => { await (await db()).delete('games', id); },
};

export const evalCache = {
  get: async (k: string) => (await db()).get('evals', k) as Promise<Line[] | undefined>,
  put: async (k: string, v: Line[]) => { await (await db()).put('evals', v, k); },
};

export const timeLog = {
  add: async (day: string, a: Activity, secs: number) => {
    const d = await db();
    const cur = ((await d.get('time', day)) ?? {}) as DayTime;
    cur[a] = (cur[a] ?? 0) + secs;
    await d.put('time', cur, day);
  },
  all: async () => {
    const d = await db();
    const keys = (await d.getAllKeys('time')) as string[];
    const vals = (await d.getAll('time')) as DayTime[];
    return Object.fromEntries(keys.map((k, i) => [k, vals[i]])) as Record<string, DayTime>;
  },
};

export const kv = {
  get: async <T>(k: string, dflt: T) => ((await (await db()).get('kv', k)) as T) ?? dflt,
  set: async (k: string, v: unknown) => { await (await db()).put('kv', v, k); },
};

/** Whole-app backup as JSON (the analysis cache is skipped; it can be rebuilt). */
export async function exportAll(): Promise<string> {
  const d = await db();
  const kvKeys = await d.getAllKeys('kv');
  return JSON.stringify({
    app: 'chess-gym', version: VERSION, exported: Date.now(),
    games: await d.getAll('games'), time: await timeLog.all(),
    kv: Object.fromEntries(await Promise.all(kvKeys.map(async k => [k, await d.get('kv', k)]))),
  });
}

export async function importAll(json: string): Promise<number> {
  const data = JSON.parse(json);
  if (data.app !== 'chess-gym') throw new Error('Not a Chess Gym backup file');
  const d = await db();
  for (const g of data.games ?? []) await d.put('games', g);
  for (const [k, v] of Object.entries(data.time ?? {})) await d.put('time', v, k);
  for (const [k, v] of Object.entries(data.kv ?? {})) await d.put('kv', v, k);
  return (data.games ?? []).length;
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

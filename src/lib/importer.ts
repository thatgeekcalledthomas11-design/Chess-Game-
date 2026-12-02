// Turns PGN text or Chess.com games into Game records.
import { Chess, DEFAULT_POSITION, type Color } from 'chess.js';
import { newId, type Game } from './db';

const clkSecs = (s: string) => s.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);

/** Parses one PGN game. `me` = your username, used to work out your colour. */
export function parsePgn(pgn: string, me: string, source: Game['source'] = 'pgn'): Game {
  const c = new Chess();
  c.loadPgn(pgn.trim());
  const h = c.header();
  const start = h.FEN ?? DEFAULT_POSITION;
  const hist = c.history({ verbose: true });
  const clocks = [...pgn.matchAll(/\[%clk ([\d:.]+)\]/g)].map(m => clkSecs(m[1]));
  const white = h.White ?? 'White', black = h.Black ?? 'Black';
  const myColor: Color = me && black.toLowerCase() === me.toLowerCase() ? 'b' : 'w';
  return {
    id: newId(), source, white, black, myColor, result: h.Result ?? '*',
    date: Date.parse((h.UTCDate ?? h.Date ?? '').replace(/\./g, '-')) || Date.now(),
    startFen: start, ucis: hist.map(m => m.from + m.to + (m.promotion ?? '')),
    clocks: clocks.length === hist.length ? clocks : undefined,
    timeControl: h.TimeControl ?? undefined, url: h.Link ?? h.Site ?? undefined,
  };
}

/** Splits pasted text holding several games. */
export function splitPgns(text: string): string[] {
  return text.split(/\n\s*\n(?=\[Event )/).map(s => s.trim()).filter(Boolean);
}

/** Fetches your Chess.com games for the last `months` months (rapid only by default). */
export async function fetchChessCom(user: string, months = 2, rapidOnly = true): Promise<Game[]> {
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/`;
  const arch = await fetch(base + 'archives');
  if (!arch.ok) throw new Error(arch.status === 404 ? 'Chess.com user not found' : `Chess.com error ${arch.status}`);
  const urls: string[] = (await arch.json()).archives.slice(-months);
  const out: Game[] = [];
  for (const u of urls) { // one request at a time, as Chess.com asks
    const r = await fetch(u);
    if (!r.ok) continue;
    for (const g of (await r.json()).games ?? []) {
      if (!g.pgn || g.rules !== 'chess' || (rapidOnly && g.time_class !== 'rapid')) continue;
      try { out.push({ ...parsePgn(g.pgn, user, 'chesscom'), url: g.url }); } catch { /* skip bad game */ }
    }
  }
  return out;
}

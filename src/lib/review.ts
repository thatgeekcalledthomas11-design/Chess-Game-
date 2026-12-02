// Game review: rates every move and explains the bad ones. Works with any Analyser (browser or Node).
import { Chess, type Color, type Square } from 'chess.js';
import type { Analyser } from './engine';
import type { Line } from './uci';
import { winPct, moveAccuracy, labelFor, isOnlyMove, gameAccuracy, type Label } from './evals';
import { NAME, fenKey, materialGain, materialGainMax, nullMoveFen, san, sanLine } from './chessutil';

export type Tag = 'allowed-mate' | 'missed-threat' | 'hung-piece' | 'missed-win' | 'positional';
export const TAG_TEXT: Record<Tag, string> = {
  'allowed-mate': 'Allowed mate', 'missed-threat': 'Missed their threat', 'hung-piece': 'Hung a piece',
  'missed-win': 'Missed a win', positional: 'Positional',
};

export interface MoveReview {
  ply: number; color: Color; san: string; uci: string; fenBefore: string;
  bestUci: string; bestSan: string; bestLine: string[];
  winBefore: number; winAfter: number; accuracy: number; label: Label;
  tag?: Tag; explain?: string;
}
export interface GameReview {
  version: 1; depth: number; whiteWins: number[]; moves: MoveReview[];
  accuracy: { w: number | null; b: number | null };
}

export interface ReviewOpts {
  myColor?: Color; quickDepth?: number; deepDepth?: number;
  onProgress?: (done: number, total: number) => void;
  cache?: { get(k: string): Promise<Line[] | undefined>; put(k: string, v: Line[]): Promise<void> };
}

export async function reviewGame(startFen: string, ucis: string[], engine: Analyser, o: ReviewOpts = {}): Promise<GameReview> {
  const quick = o.quickDepth ?? 12, deep = o.deepDepth ?? 16;
  const fens = [startFen];
  const c = new Chess(startFen);
  const sans: string[] = [];
  for (const u of ucis) { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); sans.push(m.san); fens.push(c.fen()); }

  const mem = new Map<string, Line[]>();
  async function lines(fen: string, depth: number, multipv = 2): Promise<Line[]> {
    const k = `${fenKey(fen)}|${depth}|${multipv}`;
    let r = mem.get(k) ?? (await o.cache?.get(k));
    if (!r) { r = await engine.analyse(fen, { depth, multipv }); await o.cache?.put(k, r); }
    mem.set(k, r);
    return r;
  }
  // Win chance for the side to move; handles finished positions without the engine.
  function sideWin(fen: string, ls: Line[]): number {
    const g = new Chess(fen);
    if (g.isCheckmate()) return 0;
    if (g.isDraw() || !ls.length) return 50;
    return winPct(ls[0]);
  }

  const total = fens.length;
  const all: Line[][] = [];
  for (let i = 0; i < fens.length; i++) { all.push(await lines(fens[i], quick)); o.onProgress?.(i + 1, total); }

  // Deep pass on the moments that matter.
  for (let i = 0; i < ucis.length; i++) {
    const drop = sideWin(fens[i], all[i]) - (100 - sideWin(fens[i + 1], all[i + 1]));
    if (drop >= 4 || isOnlyMove(all[i])) {
      all[i] = await lines(fens[i], deep);
      all[i + 1] = await lines(fens[i + 1], deep);
    }
  }

  const moves: MoveReview[] = [];
  const whiteWins = fens.map((f, i) => { const w = sideWin(f, all[i]); return f.split(' ')[1] === 'w' ? w : 100 - w; });
  for (let i = 0; i < ucis.length; i++) {
    const color = fens[i].split(' ')[1] as Color;
    const winBefore = sideWin(fens[i], all[i]);
    const winAfter = 100 - sideWin(fens[i + 1], all[i + 1]);
    const best = all[i][0];
    const playedBest = !!best && best.uci === ucis[i];
    const m: MoveReview = {
      ply: i + 1, color, san: sans[i], uci: ucis[i], fenBefore: fens[i],
      bestUci: best?.uci ?? ucis[i], bestSan: best ? san(fens[i], best.uci) : sans[i],
      bestLine: best ? sanLine(fens[i], best.pv) : [],
      winBefore, winAfter, accuracy: moveAccuracy(winBefore, winAfter),
      label: labelFor(winBefore - winAfter, playedBest, isOnlyMove(all[i])),
    };
    if ((m.label === 'blunder' || m.label === 'mistake') && (!o.myColor || o.myColor === color)) {
      Object.assign(m, await whyTag(fens[i], fens[i + 1], all[i], all[i + 1], m, i ? sans[i - 1] : '', lines));
    }
    moves.push(m);
  }
  const accs = moves.map(m => m.accuracy);
  return {
    version: 1, depth: quick, whiteWins, moves,
    accuracy: { w: gameAccuracy(whiteWins, accs, 'w'), b: gameAccuracy(whiteWins, accs, 'b') },
  };
}

const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const piece = (fen: string, sq: string) => new Chess(fen).get(sq as Square);
const sqOf = (uci: string) => uci.slice(2, 4);

/** Works out why a bad move was bad. First matching rule wins; otherwise "positional". */
async function whyTag(
  before: string, after: string, ls: Line[], reply: Line[], m: MoveReview, prevSan: string,
  lines: (fen: string, d: number, mpv?: number) => Promise<Line[]>,
): Promise<{ tag: Tag; explain: string }> {
  const me = m.color, them = opp(me);
  const r = reply[0];
  const replyGain = r ? (r.mate !== undefined && r.mate > 0 ? 99 : materialGain(after, r.pv, them)) : 0;
  const replyText = r ? sanLine(after, r.pv, 4).join(' ') : '';

  if (r?.mate !== undefined && r.mate > 0)
    return { tag: 'allowed-mate', explain: `This allowed mate in ${r.mate}: ${replyText}.` };

  const nf = nullMoveFen(before);
  if (nf && r && replyGain >= 2) {
    const t = (await lines(nf, 10, 1))[0];
    const threatGain = t ? (t.mate !== undefined && t.mate > 0 ? 99 : materialGain(nf, t.pv, them)) : 0;
    if (t && threatGain >= 2 && (t.uci === r.uci || sqOf(t.uci) === sqOf(r.uci))) {
      const target = piece(nf, sqOf(t.uci));
      const what = t.mate !== undefined && t.mate > 0 ? 'mate' : target && target.color === me ? `your ${NAME[target.type]} on ${sqOf(t.uci)}` : 'material';
      return { tag: 'missed-threat', explain: `${prevSan ? `Their last move ${prevSan}` : 'They'} threatened ${san(nf, t.uci)}, winning ${what}. ${m.san} didn't deal with it. Best was ${m.bestSan}.` };
    }
  }

  const victim = r ? piece(after, sqOf(r.uci)) : null;
  if (r && victim && victim.color === me && replyGain >= 2) {
    const name = NAME[victim.type], sq = sqOf(r.uci);
    const explain = sq === sqOf(m.uci)
      ? `${m.san} put your ${name} on ${sq}, where it can be won: ${replyText}.`
      : `${m.san} left your ${name} on ${sq} undefended: ${replyText}.`;
    return { tag: 'hung-piece', explain: `${explain} Best was ${m.bestSan}.` };
  }

  const b = ls[0];
  if (b && b.uci !== m.uci) {
    if (b.mate !== undefined && b.mate > 0)
      return { tag: 'missed-win', explain: `You had mate in ${b.mate}: ${m.bestLine.join(' ')}.` };
    if (materialGainMax(before, b.pv, me) >= 2) {
      const cap = piece(before, sqOf(b.uci));
      const what = cap && cap.color === them ? `their ${NAME[cap.type]}` : 'material';
      return { tag: 'missed-win', explain: `You could have won ${what} with ${m.bestSan}: ${m.bestLine.join(' ')}.` };
    }
  }
  return { tag: 'positional', explain: `Stockfish preferred ${m.bestSan}: ${m.bestLine.slice(0, 4).join(' ')}.` };
}

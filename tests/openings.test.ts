// Every course line must be legal, and none of the moves it teaches may lose 8+ points of win chance.
import { Chess } from 'chess.js';
import { COURSES, parseChapter } from '../src/content/openings';
import { winPct } from '../src/lib/evals';
import { nodeEngine } from './nodeEngine';

const eng = nodeEngine();
let fails = 0;
const sideWin = async (fen: string) => {
  const c = new Chess(fen);
  if (c.isCheckmate()) return 0;
  return winPct((await eng.analyse(fen, { depth: 14 }))[0] ?? {});
};
for (const course of COURSES) for (const ch of course.chapters) {
  let steps;
  try { steps = parseChapter(ch.pgn); } catch (e) { fails++; console.log(`FAIL ${ch.id}: illegal move (${(e as Error).message})`); continue; }
  let fen = new Chess().fen();
  for (const s of steps) {
    if (fen.split(' ')[1] === course.color) {
      const before = await sideWin(fen), after = 100 - (await sideWin(s.fenAfter));
      if (before - after >= 8) { fails++; console.log(`FAIL ${ch.id}: ${s.san} drops ${Math.round(before - after)} (win ${Math.round(after)}%)`); }
    }
    fen = s.fenAfter;
  }
}
eng.quit();
console.log(fails ? `${fails} problems` : 'all opening lines OK');
process.exit(fails ? 1 : 0);

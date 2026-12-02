// Each drill must be clearly winning for your side.
import { Chess } from 'chess.js';
import { DRILLS } from '../src/content/drills';
import { winPct } from '../src/lib/evals';
import { nodeEngine } from './nodeEngine';
const eng = nodeEngine(); let fails = 0;
for (const d of DRILLS) {
  const c = new Chess(d.fen); const me = d.me ?? 'w';
  const w = winPct((await eng.analyse(d.fen, { depth: 16 }))[0] ?? {});
  const mine = c.turn() === me ? w : 100 - w;
  // lone-rook mates score ~82% for the engine but are a forced win
  if (mine < 80) { fails++; console.log(`FAIL ${d.id}: your win chance ${Math.round(mine)}%`); }
}
eng.quit(); console.log(fails ? `${fails} drills not winning` : 'all drills winning'); process.exit(fails ? 1 : 0);

// Checks the review labels and "why" tags on games with known mistakes. Prints failures only.
import { Chess, DEFAULT_POSITION, type Color } from 'chess.js';
import { reviewGame, type Tag } from '../src/lib/review';
import { nodeEngine } from './nodeEngine';

interface Case { name: string; san: string; me: Color; ply: number; tag: Tag }
const cases: Case[] = [
  { name: 'bishop left en prise to a pawn', san: 'e4 e5 Nf3 Nc6 Bb5 a6 Nc3 axb5', me: 'w', ply: 7, tag: 'missed-threat' },
  { name: 'knight check that just loses the knight', san: 'e4 d5 Nc3 dxe4 Nxe4 Qd5 Nf6+ exf6', me: 'w', ply: 7, tag: 'hung-piece' },
  { name: 'allows Scholar\'s mate', san: 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#', me: 'b', ply: 6, tag: 'allowed-mate' },
  { name: 'misses their Nxe5 blunder (Qg5)', san: 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 d6', me: 'b', ply: 8, tag: 'missed-punish' },
  { name: 'walks into a knight fork', san: 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+', me: 'b', ply: 8, tag: 'walked-into-tactic' },
  { name: 'queen grabs a pawn and is lost', san: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4 Qxd4 c5 Qd5 d6 Bb5+ Bd7 Bxd7+ Qxd7 Qxb7', me: 'w', ply: 17, tag: 'hung-piece' },
  { name: 'misses the hanging bishop after ...Bf5', san: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 Qb6 Qb3 c4 Qc2 Bf5 Qc1', me: 'w', ply: 15, tag: 'missed-punish' },
];

const toUci = (san: string) => { const c = new Chess(); return san.split(' ').map(s => { const m = c.move(s); return m.from + m.to + (m.promotion ?? ''); }); };

const eng = nodeEngine();
let fails = 0;
for (const k of cases) {
  const t0 = Date.now();
  const r = await reviewGame(DEFAULT_POSITION, toUci(k.san), eng, { myColor: k.me });
  const m = r.moves[k.ply - 1];
  const ok = m.tag === k.tag && (m.label === 'blunder' || m.label === 'mistake');
  if (!ok) { fails++; console.log(`FAIL ${k.name}: got ${m.label}/${m.tag}: ${m.explain}`); }
  else console.log(`ok   ${k.name} (${Date.now() - t0} ms): ${m.explain}`);
}
eng.quit();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);

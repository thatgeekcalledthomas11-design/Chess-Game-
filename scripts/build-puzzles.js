// Turns the Lichess puzzle CSV (CC0, database.lichess.org) into small JSON files the app loads on demand.
// Usage: zstd -dc lichess_db_puzzle.csv.zst | node scripts/build-puzzles.js
//        node scripts/build-puzzles.js scripts/sample-puzzles.csv   (small local sample)
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Chess } from 'chess.js';

const OUT = 'public/puzzles/';
const PHASE_CAP = { opening: 1000, middlegame: 2000, endgame: 1000 };
// Opening courses: which tag to match and which side you solve as.
const COURSES = { london: ['London_System', 'w'], carokann: ['Caro-Kann_Defense', 'b'], slav: ['Slav_Defense', 'b'] };

const input = process.argv[2] ? createReadStream(process.argv[2]) : process.stdin;
const bands = {}; // band -> phase -> rows
const courses = Object.fromEntries(Object.keys(COURSES).map(k => [k, []]));
let read = 0;

for await (const line of createInterface({ input })) {
  if (!line || line.startsWith('PuzzleId')) continue;
  read++;
  const [id, fen, moves, rating, , pop, plays, themes, , openingTags = ''] = line.split(',');
  const r = +rating, p = +pop, n = +plays;
  const score = p * Math.log10(n + 10);
  const row = [id, fen, moves, r, themes];
  // Solver = the side that does NOT move first (the first move is the opponent's).
  const solver = fen.split(' ')[1] === 'w' ? 'b' : 'w';
  for (const [k, [tag, side]] of Object.entries(COURSES))
    if (openingTags.includes(tag) && solver === side && r >= 400 && r <= 2000 && p >= 50 && n >= 100) courses[k].push([score, row]);
  if (r < 400 || r >= 1900 || p < 80 || n < 500) continue;
  const phase = themes.includes('endgame') ? 'endgame' : themes.includes('opening') ? 'opening' : 'middlegame';
  const b = Math.floor(r / 100) * 100;
  ((bands[b] ??= {})[phase] ??= []).push([score, row]);
}

const top = (list, cap) => list.sort((a, b) => b[0] - a[0]).slice(0, cap).map(x => x[1]);
const valid = row => { try { const c = new Chess(row[1]); for (const m of row[2].split(' ')) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); return true; } catch { return false; } };

mkdirSync(OUT, { recursive: true });
const index = { generated: new Date().toISOString(), bands: {}, courses: {} };
for (const [b, phases] of Object.entries(bands)) {
  const rows = Object.entries(phases).flatMap(([ph, list]) => top(list, PHASE_CAP[ph])).filter(valid);
  writeFileSync(`${OUT}p${b}.json`, JSON.stringify(rows));
  index.bands[b] = rows.length;
}
for (const [k, list] of Object.entries(courses)) {
  const rows = top(list, 600).filter(valid);
  writeFileSync(`${OUT}course-${k}.json`, JSON.stringify(rows));
  index.courses[k] = rows.length;
}
writeFileSync(`${OUT}index.json`, JSON.stringify(index));
console.log(`read ${read} puzzles`, JSON.stringify(index));

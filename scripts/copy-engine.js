// Copies the Stockfish browser builds into public/engine so they are served as static files.
import { copyFileSync, mkdirSync } from 'node:fs';
const src = 'node_modules/stockfish/bin/';
const out = 'public/engine/';
mkdirSync(out, { recursive: true });
const files = ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm'];
// The full engine (~99 MB) is only copied when FULL_ENGINE=1, so normal builds stay small.
if (process.env.FULL_ENGINE === '1') files.push('stockfish-19-single.js', 'stockfish-19-single.wasm');
for (const f of files) copyFileSync(src + f, out + f);
console.log('engine files copied:', files.join(', '));

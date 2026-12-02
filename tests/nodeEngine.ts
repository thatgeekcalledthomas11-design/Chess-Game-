// Runs the same lite Stockfish build in Node for tests.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Analyser } from '../src/lib/engine';
import { LineCollector, searchCommands, type Line, type SearchOpts } from '../src/lib/uci';

export function nodeEngine(): Analyser & { quit(): void } {
  const p = spawn('node', ['node_modules/stockfish/scripts/cli.js', 'lite-single']);
  let handler: ((t: string) => void) | null = null;
  createInterface({ input: p.stdout }).on('line', t => handler?.(t));
  const send = (c: string) => p.stdin.write(c + '\n');
  let queue: Promise<unknown> = new Promise<void>(res => { handler = t => { if (t === 'readyok') res(); }; send('uci'); send('isready'); });
  return {
    analyse(fen: string, o: SearchOpts) {
      const run = () => new Promise<Line[]>(res => {
        const c = new LineCollector();
        handler = t => { const r = c.feed(t); if (r) res(r); };
        searchCommands(fen, o).forEach(send);
      });
      const r = queue.then(run);
      queue = r;
      return r;
    },
    quit() { send('quit'); p.kill(); },
  };
}

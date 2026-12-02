// Stockfish in a Web Worker. One search at a time; requests queue up so the screen never freezes.
import { LineCollector, searchCommands, type Line, type SearchOpts } from './uci';

export type EngineKind = 'lite' | 'full';
export interface Analyser { analyse(fen: string, o: SearchOpts): Promise<Line[]> }

const FILES: Record<EngineKind, string> = {
  lite: 'engine/stockfish-19-lite-single.js',
  full: 'engine/stockfish-19-single.js',
};

export class Engine implements Analyser {
  private worker: Worker;
  private queue: Promise<unknown> = Promise.resolve();
  private onLine: ((t: string) => void) | null = null;
  readonly ready: Promise<void>;
  private gen = 0; // bumps on cancel so queued searches are skipped

  constructor(readonly kind: EngineKind) {
    this.worker = new Worker(import.meta.env.BASE_URL + FILES[kind]);
    this.worker.onmessage = e => this.onLine?.(String(e.data));
    this.ready = this.waitFor(['uci', 'setoption name Hash value 32', 'isready'], t => t === 'readyok');
  }

  private waitFor(cmds: string[], done: (t: string) => boolean): Promise<void> {
    return new Promise(res => {
      this.onLine = t => { if (done(t)) res(); };
      cmds.forEach(c => this.worker.postMessage(c));
    });
  }

  analyse(fen: string, o: SearchOpts): Promise<Line[]> {
    const g = this.gen;
    const run = async () => {
      await this.ready;
      if (g !== this.gen) return [];
      return new Promise<Line[]>(res => {
        const c = new LineCollector();
        this.onLine = t => { const r = c.feed(t); if (r) res(r); };
        searchCommands(fen, o).forEach(cmd => this.worker.postMessage(cmd));
      });
    };
    const p = this.queue.then(run, run);
    this.queue = p;
    return p;
  }

  /** Drops queued searches and stops the current one. */
  cancel() { this.gen++; this.worker.postMessage('stop'); }
  newGame() { this.worker.postMessage('ucinewgame'); }
  destroy() { this.worker.terminate(); }
}

// One shared engine per kind, created on first use.
const engines: Partial<Record<EngineKind, Engine>> = {};
export function getEngine(kind: EngineKind): Engine {
  return (engines[kind] ??= new Engine(kind));
}

/** True if the full engine files are hosted with the app. */
export async function fullEngineAvailable(): Promise<boolean> {
  try {
    const r = await fetch(import.meta.env.BASE_URL + FILES.full, { method: 'HEAD' });
    return r.ok;
  } catch { return false; }
}

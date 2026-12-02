// Shared UCI parsing, used by the browser engine and the Node test engine.

/** One engine line. Score is from the side to move's point of view. */
export interface Line { uci: string; cp?: number; mate?: number; pv: string[]; depth: number }

export interface SearchOpts { depth?: number; movetime?: number; multipv?: number }

/** Builds the UCI commands for one search. */
export function searchCommands(fen: string, o: SearchOpts): string[] {
  const go = o.movetime ? `go movetime ${o.movetime}` : `go depth ${o.depth ?? 12}`;
  return [`setoption name MultiPV value ${o.multipv ?? 1}`, `position fen ${fen}`, go];
}

/** Collects info lines until bestmove; call feed() for each engine output line. */
export class LineCollector {
  private lines = new Map<number, Line>();
  feed(text: string): Line[] | null {
    if (text.startsWith('bestmove')) {
      const out = [...this.lines.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
      if (!out.length) { // no legal moves (mate/stalemate) or instant move
        const bm = text.split(' ')[1];
        if (bm && bm !== '(none)') out.push({ uci: bm, pv: [bm], depth: 0, cp: 0 });
      }
      return out;
    }
    if (!text.startsWith('info') || !text.includes(' pv ')) return null;
    const t = text.split(' ');
    const at = (k: string) => { const i = t.indexOf(k); return i < 0 ? undefined : t[i + 1]; };
    if (t.includes('lowerbound') || t.includes('upperbound')) return null;
    const pv = t.slice(t.indexOf('pv') + 1);
    const line: Line = { uci: pv[0], pv, depth: Number(at('depth') ?? 0) };
    const kind = at('score');
    const val = Number(t[t.indexOf('score') + 2]);
    if (kind === 'cp') line.cp = val; else if (kind === 'mate') line.mate = val;
    this.lines.set(Number(at('multipv') ?? 1), line);
    return null;
  }
}

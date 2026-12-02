// Live Stockfish analysis of any position: evaluation bar and top 3 moves (also drawn as arrows by the parent).
import { useEffect, useState } from 'preact/hooks';
import { getEngine } from '../lib/engine';
import { loadSettings } from '../lib/settings';
import { winPct } from '../lib/evals';
import { sanLine } from '../lib/chessutil';
import type { Line } from '../lib/uci';

/** Top `n` engine lines for a position, refreshed when it changes (null while thinking or off). */
export function useEngineLines(fen: string, on: boolean, n = 3): Line[] | null {
  const [lines, setLines] = useState<Line[] | null>(null);
  useEffect(() => {
    if (!on) { setLines(null); return; }
    let live = true;
    setLines(null);
    loadSettings().then(s => getEngine(s.engine).analyse(fen, { depth: 14, multipv: n })).then(ls => { if (live) setLines(ls); });
    return () => { live = false; };
  }, [fen, on]);
  return lines;
}

/** Score as text from White's side: "+1.4", "-0.3", "M3", "-M2". */
export function evalText(l: Line, whiteToMove: boolean): string {
  const s = whiteToMove ? 1 : -1;
  if (l.mate !== undefined) return `${l.mate * s < 0 ? '-' : ''}M${Math.abs(l.mate)}`;
  const v = ((l.cp ?? 0) * s) / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
}

export function EnginePanel({ fen, lines }: { fen: string; lines: Line[] | null }) {
  const wtm = fen.split(' ')[1] === 'w';
  const white = lines?.[0] ? (wtm ? winPct(lines[0]) : 100 - winPct(lines[0])) : 50;
  return <div class="card">
    <div style="display:flex;height:10px;border-radius:5px;overflow:hidden;background:#333;margin-bottom:8px">
      <div style={{ width: `${white}%`, background: '#e8e6e3' }} /></div>
    {!lines ? <span class="muted">Stockfish is thinking…</span> : lines.map((l, i) =>
      <div style="padding:3px 0"><span class="pill" style={{ background: ['#15781b', '#003088', '#4a6a8a'][i], color: '#fff' }}>{evalText(l, wtm)}</span>
        <span>{sanLine(fen, l.pv, 6).join(' ')}</span></div>)}
  </div>;
}

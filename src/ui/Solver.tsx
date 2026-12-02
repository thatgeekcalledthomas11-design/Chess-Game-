// A board where you must find the right moves of a line. The opponent's moves play automatically.
// Used by puzzles, mistake puzzles and opening practice.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Chess, type Color } from 'chess.js';
import { Board } from './Board';
import { NAME } from '../lib/chessutil';

interface Props {
  fen: string; line: string[]; me: Color;
  onDone: (solved: boolean) => void;
  onStep?: (ply: number) => void; // number of line moves played so far
  accept?: (fen: string, uci: string) => Promise<boolean>; // allow other good moves
}
const play = (c: Chess, u: string) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });

export function Solver({ fen, line, me, onDone, onStep, accept }: Props) {
  const [i, setI] = useState(0);
  const [msg, setMsg] = useState('');
  const [hint, setHint] = useState<string | null>(null);
  const failed = useRef(false), wrongHere = useRef(0), done = useRef(false);
  const c = new Chess(fen);
  line.slice(0, i).forEach(u => play(c, u));

  // Reset when a new line arrives.
  useEffect(() => { setI(0); setMsg(''); setHint(null); failed.current = false; wrongHere.current = 0; done.current = false; }, [fen, line.join(' ')]);
  useEffect(() => { onStep?.(i); }, [i]);
  // Opponent's moves play themselves.
  useEffect(() => {
    if (i >= line.length) { if (!done.current) { done.current = true; onDone(!failed.current); } return; }
    if (c.turn() !== me) { const t = setTimeout(() => setI(i + 1), i === 0 ? 600 : 450); return () => clearTimeout(t); }
  }, [i, fen, line.join(' ')]);

  async function move(uci: string) {
    const want = line[i];
    const test = new Chess(c.fen());
    try { play(test, uci); } catch { return; }
    let ok = uci.slice(0, 4) === want.slice(0, 4) || (test.isCheckmate() && i === line.length - 1);
    if (!ok && accept && i === line.length - 1) { setMsg('Checking your move…'); ok = await accept(c.fen(), uci); }
    if (ok) { wrongHere.current = 0; setHint(null); setMsg(''); setI(i + 1); return; }
    failed.current = true; wrongHere.current++;
    if (wrongHere.current === 1) {
      const p = c.get(want.slice(0, 2) as never) as { type: keyof typeof NAME } | null;
      setMsg(`Not quite. Hint: move your ${p ? NAME[p.type] : 'piece'}.`); setHint(want.slice(0, 2));
    } else { setMsg(`The move was ${new Chess(c.fen()).move({ from: want.slice(0, 2), to: want.slice(2, 4), promotion: want[4] || 'q' }).san}.`); setHint(null); setI(i + 1); }
  }

  const last = i > 0 ? line[i - 1] : undefined;
  return <>
    <Board fen={c.fen()} orientation={me === 'w' ? 'white' : 'black'} canMove={i < line.length && c.turn() === me}
      lastMove={last} onMove={u => move(u.length === 4 && /[18]$/.test(u.slice(2)) && c.get(u.slice(0, 2) as never)?.type === 'p' ? u + 'q' : u)}
      arrows={hint ? [{ uci: hint, brush: 'blue' }] : []} />
    {msg && <p style="margin:8px 0">{msg}</p>}
  </>;
}

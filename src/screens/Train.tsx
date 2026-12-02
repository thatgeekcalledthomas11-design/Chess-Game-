// Training extras: endgame and convert-the-win drills, threat spotter, board vision.
import { useEffect, useState } from 'preact/hooks';
import { Chess, SQUARES, type Color, type Square } from 'chess.js';
import { Board } from '../ui/Board';
import { DRILLS, type Drill } from '../content/drills';
import { kv, type StartFrom } from '../lib/db';
import { pickPuzzle } from '../lib/puzzles';
import { NAME } from '../lib/chessutil';

export function Train({ tool }: { tool?: string }) {
  if (tool === 'threats') return <Threats />;
  if (tool === 'vision') return <Vision />;
  return <TrainMenu />;
}

async function startDrill(d: Drill) {
  const from: StartFrom = { fen: d.fen, me: d.me ?? 'w', label: `Drill: ${d.title}. ${d.goal}`, drill: d.id, level: d.level };
  await kv.set('startFrom', from); await kv.set('active', null);
  location.hash = '#/play';
}

function TrainMenu() {
  const [wins, setWins] = useState<Record<string, number>>({});
  const [best, setBest] = useState({ threats: 0, vision: 0 });
  useEffect(() => { kv.get('drillWins', {}).then(setWins); kv.get('trainBest', { threats: 0, vision: 0 }).then(setBest); }, []);
  const group = (g: Drill['group']) => DRILLS.filter(d => d.group === g).map(d => <div class="card">
    <div class="row"><b>{d.title}</b><span class={(wins[d.id] ?? 0) >= 3 ? 'lbl-best' : 'muted'} style="text-align:right;flex:0 0 auto">
      {(wins[d.id] ?? 0) >= 3 ? 'Passed ✓' : `${wins[d.id] ?? 0}/3 wins`}</span></div>
    <p class="muted" style="margin:4px 0 8px">{d.goal}</p>
    <button style="width:100%" onClick={() => startDrill(d)}>Start</button></div>);
  return <main>
    <h1>Train</h1>
    <div class="grid2">
      <a href="#/train/threats"><button class="big" style="width:100%">Threat spotter<div class="muted">Best streak {best.threats}</div></button></a>
      <a href="#/train/vision"><button class="big" style="width:100%">Board vision<div class="muted">Best {best.vision} in 60s</div></button></a>
    </div>
    <h2>Endgame drills</h2>{group('endgame')}
    <h2>Convert the win</h2>{group('convert')}
  </main>;
}

async function saveBest(k: 'threats' | 'vision', v: number) {
  const b = await kv.get('trainBest', { threats: 0, vision: 0 });
  if (v > b[k]) await kv.set('trainBest', { ...b, [k]: v });
}

/** After the opponent's move, tap every one of your pieces that the moved piece now attacks. */
function Threats() {
  const [pos, setPos] = useState<{ fen: string; last: string; san: string; me: Color; targets: string[] } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [shown, setShown] = useState<null | boolean>(null);
  const [streak, setStreak] = useState(0);

  async function next() {
    setPicked([]); setShown(null); setPos(null);
    for (let t = 0; t < 15; t++) {
      const p = await pickPuzzle(600 + Math.random() * 800);
      if (!p) break;
      const c = new Chess(p.fen);
      const m = c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] || 'q' });
      const me = c.turn(), them: Color = me === 'w' ? 'b' : 'w';
      const targets = SQUARES.filter(s => { const pc = c.get(s); return pc && pc.color === me && pc.type !== 'k' && c.attackers(s, them).includes(m.to as Square); });
      if (targets.length) { setPos({ fen: c.fen(), last: m.from + m.to, san: m.san, me, targets }); return; }
    }
  }
  useEffect(() => { next(); }, []);
  if (!pos) return <main><h1>Threat spotter</h1><p class="muted">Loading…</p></main>;

  const right = shown !== null && pos.targets.every(t => picked.includes(t)) && picked.every(p => pos.targets.includes(p));
  const check = () => { const ok = pos.targets.every(t => picked.includes(t)) && picked.every(p => pos.targets.includes(p));
    setShown(ok); const s = ok ? streak + 1 : 0; setStreak(s); saveBest('threats', s); };
  const circles = shown === null ? picked.map(s => ({ uci: s, brush: 'blue' as const }))
    : [...pos.targets.map(s => ({ uci: s, brush: (picked.includes(s) ? 'green' : 'red') as 'green' | 'red' })), ...picked.filter(s => !pos.targets.includes(s)).map(s => ({ uci: s, brush: 'blue' as const }))];
  const c = new Chess(pos.fen);
  return <main>
    <div class="row"><h1 style="margin:4px 0">Threat spotter</h1><span class="muted" style="text-align:right">Streak {streak}</span></div>
    <p class="muted" style="margin:0 0 6px">They just played <b>{pos.san}</b>. Tap every one of your pieces that it now attacks, then Check.</p>
    <Board fen={pos.fen} orientation={pos.me === 'w' ? 'white' : 'black'} lastMove={pos.last} arrows={circles}
      onSelect={s => { if (shown !== null) return; const pc = c.get(s as Square); if (!pc || pc.color !== pos.me) return;
        setPicked(picked.includes(s) ? picked.filter(x => x !== s) : [...picked, s]); }} />
    {shown === null ? <button class="primary" style="width:100%;margin-top:10px" onClick={check}>Check ({picked.length} picked)</button>
      : <div class="card"><b class={right ? 'lbl-best' : 'lbl-blunder'}>{right ? 'Spot on!' : 'Not quite.'}</b>
        <p style="margin:4px 0 0">{pos.san} attacks your {pos.targets.map(t => `${NAME[c.get(t as Square)!.type]} on ${t}`).join(' and ')}.</p>
        <button class="primary" style="width:100%;margin-top:8px" onClick={next}>Next</button></div>}
  </main>;
}

/** Name the highlighted square, as many as you can in 60 seconds. No coordinates on the board. */
function Vision() {
  const [left, setLeft] = useState(0);
  const [score, setScore] = useState(0);
  const [q, setQ] = useState<{ sq: string; opts: string[]; white: boolean } | null>(null);
  const [flash, setFlash] = useState('');
  const newQ = () => {
    const sq = SQUARES[Math.floor(Math.random() * 64)];
    const opts = new Set([sq]);
    while (opts.size < 4) opts.add(SQUARES[Math.floor(Math.random() * 64)]);
    setQ({ sq, opts: [...opts].sort(() => Math.random() - 0.5), white: Math.random() < 0.5 });
  };
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => { setLeft(left - 1); if (left === 1) saveBest('vision', score); }, 1000);
    return () => clearTimeout(t);
  }, [left]);
  const start = () => { setScore(0); setLeft(60); newQ(); };
  return <main>
    <div class="row"><h1 style="margin:4px 0">Board vision</h1><span class="muted" style="text-align:right">{left ? `${left}s · ` : ''}Score {score}</span></div>
    <Board fen="8/8/8/8/8/8/8/K6k w - - 0 1" orientation={q?.white === false ? 'black' : 'white'} coords={false} arrows={left && q ? [{ uci: q.sq, brush: 'green' }] : []} />
    {left && q ? <div class="grid2" style="margin-top:10px">{q.opts.map(o =>
      <button class="big" onClick={() => { const ok = o === q.sq; if (ok) setScore(score + 1); setFlash(ok ? '' : `That was ${q.sq}`); newQ(); }}>{o}</button>)}</div>
      : <><p class="muted">{score ? `Time! You named ${score} squares.` : 'Name the circled square. The board flips sometimes, and there are no coordinates.'}</p>
        <button class="primary big" style="width:100%" onClick={start}>Start 60 seconds</button></>}
    {flash && left > 0 && <p class="lbl-mistake">{flash}</p>}
  </main>;
}

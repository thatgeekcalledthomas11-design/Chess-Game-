// Jump-in: start from a random moment of a real game and play it out against the bot.
import { useEffect, useState } from 'preact/hooks';
import { Chess, type Color } from 'chess.js';
import { Board } from '../ui/Board';
import { games, kv, type Situation, type StartFrom } from '../lib/db';
import { getEngine } from '../lib/engine';
import { winPct } from '../lib/evals';
import { loadSettings } from '../lib/settings';
import { pickPuzzle } from '../lib/puzzles';
import { VALUE } from '../lib/chessutil';

type Phase = 'any' | 'opening' | 'middlegame' | 'endgame';
interface Found { fen: string; last?: string; lastSan?: string; source: string; win: number; phase: Phase }

const SITUATION: Record<Situation, string> = { any: 'Any', even: 'Even', winning: 'Winning (convert it)', losing: 'Losing (save it)' };
const fits = (s: Situation, w: number) => s === 'any' ? w > 3 && w < 97 : s === 'even' ? w >= 35 && w <= 65 : s === 'winning' ? w >= 70 && w <= 97 : w >= 8 && w <= 30;

function phaseOf(fen: string, ply: number): Phase {
  let pieces = 0;
  for (const row of new Chess(fen).board()) for (const p of row) if (p && p.type !== 'p' && p.type !== 'k') pieces += VALUE[p.type];
  return pieces <= 26 ? 'endgame' : ply < 20 ? 'opening' : 'middlegame';
}

/** One random candidate position from your games or from real games in the puzzle set. */
async function candidate(phase: Phase): Promise<Omit<Found, 'win'> | null> {
  const mine = (await games.all()).filter(g => g.ucis.length >= 24);
  if (mine.length && Math.random() < 0.5) {
    const g = mine[Math.floor(Math.random() * mine.length)];
    const ply = 16 + Math.floor(Math.random() * (g.ucis.length - 22));
    const c = new Chess(g.startFen);
    let lastSan = '';
    g.ucis.slice(0, ply).forEach(u => { lastSan = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san; });
    if (c.isGameOver()) return null;
    return { fen: c.fen(), last: g.ucis[ply - 1], lastSan, source: 'one of your games', phase: phaseOf(c.fen(), ply) };
  }
  const p = await pickPuzzle(700 + Math.random() * 800, phase === 'any' ? undefined : phase);
  if (!p) return null;
  const c = new Chess(p.fen);
  const m = c.move({ from: p.moves[0].slice(0, 2), to: p.moves[0].slice(2, 4), promotion: p.moves[0][4] || 'q' });
  const ph: Phase = p.themes.includes('endgame') ? 'endgame' : p.themes.includes('opening') ? 'opening' : 'middlegame';
  return { fen: c.fen(), last: p.moves[0], lastSan: m.san, source: 'a real online game', phase: ph };
}

export function JumpIn() {
  const [phase, setPhase] = useState<Phase>('any');
  const [side, setSide] = useState<'random' | Color>('random');
  const [sit, setSit] = useState<Situation>('even');
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState('');
  const [stats, setStats] = useState<Record<string, { w: number; d: number; l: number }>>({});
  useEffect(() => { kv.get('jumpStats', {}).then(setStats); }, []);

  async function find() {
    setFound(null); setBusy('Finding a position…');
    const eng = getEngine((await loadSettings()).engine);
    for (let tries = 0; tries < 20; tries++) {
      const c = await candidate(phase);
      if (!c || (phase !== 'any' && c.phase !== phase)) continue;
      const turn = c.fen.split(' ')[1] as Color;
      if (side !== 'random' && turn !== side) continue;
      const win = winPct((await eng.analyse(c.fen, { depth: 10 }))[0] ?? {});
      if (fits(sit, win)) { setFound({ ...c, win }); setBusy(''); return; }
    }
    setBusy("Couldn't find a matching position this time. Try again or loosen the options.");
  }

  async function play() {
    if (!found) return;
    const me = found.fen.split(' ')[1] as Color;
    const from: StartFrom = { fen: found.fen, me, label: `Jump-in: ${SITUATION[sit].split(' (')[0].toLowerCase()} position from ${found.source}`, jump: sit };
    await kv.set('startFrom', from);
    await kv.set('active', null);
    location.hash = '#/play';
  }

  const sel = <T extends string>(v: T, set: (x: T) => void, opts: Record<string, string>) =>
    <select value={v} onChange={e => set((e.target as HTMLSelectElement).value as T)}>{Object.entries(opts).map(([k, n]) => <option value={k}>{n}</option>)}</select>;

  return <main>
    <h1>Jump in</h1>
    <p class="muted" style="margin-top:0">Start from a random moment of a real game and play it out against the bot.</p>
    {!found && <>
      <label>Phase</label>{sel(phase, setPhase, { any: 'Any', opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame' })}
      <label>Your side</label>{sel(side, setSide, { random: 'Random', w: 'White', b: 'Black' })}
      <label>Situation</label>{sel(sit, setSit, SITUATION)}
      <button class="primary big" style="width:100%;margin-top:14px" onClick={find} disabled={!!busy && busy.endsWith('…')}>Find a position</button>
    </>}
    {busy && <p class="muted">{busy}</p>}
    {found && <>
      <Board fen={found.fen} orientation={found.fen.split(' ')[1] === 'w' ? 'white' : 'black'} lastMove={found.last} />
      <div class="card">
        <b>You play {found.fen.split(' ')[1] === 'w' ? 'White' : 'Black'}, to move.</b>
        <div class="muted">They just played {found.lastSan}. From {found.source}. Your winning chance: {Math.round(found.win)}%.</div>
        <p style="margin:6px 0 0">First: what did their last move threaten?</p>
      </div>
      <div class="row"><button class="primary" onClick={play}>Play from here</button><button onClick={find}>Another</button><button onClick={() => setFound(null)}>Options</button></div>
    </>}
    <h2>Your Jump-in record</h2>
    <div class="card">{(['even', 'winning', 'losing', 'any'] as Situation[]).map(k => {
      const r = stats[k]; return <div class="row" style="padding:3px 0"><span>{SITUATION[k]}</span>
        <span class="muted" style="text-align:right">{r ? `${r.w} won · ${r.d} drawn · ${r.l} lost` : 'No games yet'}</span></div>;
    })}</div>
  </main>;
}

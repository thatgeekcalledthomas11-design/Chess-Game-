// Play against the bot (400-1500) or full-strength Stockfish. The game in progress survives closing the app.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Chess, DEFAULT_POSITION, type Color } from 'chess.js';
import { Board } from '../ui/Board';
import { botMove, type BotLevel, type BotState } from '../lib/bot';
import { getEngine } from '../lib/engine';
import { games, kv, newId, type Situation, type StartFrom } from '../lib/db';
import { CLOCKS, loadSettings, parseClock, saveSettings, type Settings } from '../lib/settings';

interface Active {
  level: BotLevel; me: Color; clock: string; practice: boolean;
  ucis: string[]; ms: [number, number] | null; clocks: number[]; bot: BotState;
  startFen: string; label?: string; jump?: Situation; drill?: string; check: boolean;
}
const LEVELS: BotLevel[] = [400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 'max'];
const botName = (l: BotLevel) => (l === 'max' ? 'Stockfish (full strength)' : `Bot ${l}`);
const fmt = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const chessOf = (start: string, ucis: string[]) => { const c = new Chess(start); ucis.forEach(u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' })); return c; };

export function Play() {
  const [set, setSet] = useState<Settings | null>(null);
  const [g, setG] = useState<Active | null>(null);
  const [over, setOver] = useState<{ text: string; id: string } | null>(null);
  const [now, setNow] = useState(Date.now());
  const turnStart = useRef(Date.now());
  const thinking = useRef(false);
  const [pending, setPending] = useState<string | null>(null);
  const [ticks, setTicks] = useState<boolean[]>([false, false, false]);
  const [boardKey, setBoardKey] = useState(0);
  const [promo, setPromo] = useState<string | null>(null);
  /** Your move goes through the blunder-check prompt if it's on. */
  const submit = (uci: string) => { if (g?.check) { setPending(uci); setTicks([false, false, false]); } else play(uci); };

  useEffect(() => { (async () => { setSet(await loadSettings()); const a = await kv.get<Active | null>('active', null); setG(a && { ...a, startFen: a.startFen ?? DEFAULT_POSITION, check: a.check ?? false }); turnStart.current = Date.now(); })(); }, []);

  const c = g ? chessOf(g.startFen, g.ucis) : new Chess();
  const turn = c.turn();
  const idx = (col: Color) => (col === 'w' ? 0 : 1);
  const left = (col: Color) => (!g?.ms ? 0 : g.ms[idx(col)] - (turn === col && !over ? now - turnStart.current : 0));

  const ending = useRef(false);
  async function finish(game: Active, result: string, text: string) {
    if (ending.current) return;
    ending.current = true;
    const id = newId();
    await games.put({
      id, date: Date.now(), source: 'app', myColor: game.me, result, startFen: game.startFen, ucis: game.ucis, label: game.label, jump: game.jump,
      white: game.me === 'w' ? 'You' : botName(game.level), black: game.me === 'b' ? 'You' : botName(game.level),
      clocks: game.ms ? game.clocks : undefined, timeControl: game.clock,
    });
    await kv.set('active', null);
    if (game.drill && result !== '1/2-1/2' && (result === '1-0') === (game.me === 'w')) {
      const w = await kv.get<Record<string, number>>('drillWins', {});
      w[game.drill] = (w[game.drill] ?? 0) + 1; await kv.set('drillWins', w);
    }
    if (game.jump) { // Jump-in record by situation
      const st = await kv.get<Record<string, { w: number; d: number; l: number }>>('jumpStats', {});
      const r = (st[game.jump] ??= { w: 0, d: 0, l: 0 });
      if (result === '1/2-1/2') r.d++; else if ((result === '1-0') === (game.me === 'w')) r.w++; else r.l++;
      await kv.set('jumpStats', st);
    }
    setOver({ text, id });
  }

  function play(uci: string, base: Active | null = g) {
    const g = base; // the game to add the move to (usually the current one)
    if (!g || over) return;
    const ch = chessOf(g.startFen, g.ucis);
    const mover = ch.turn();
    try { ch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch { return; }
    const next: Active = { ...g, ucis: [...g.ucis, uci], clocks: [...g.clocks] };
    if (g.ms) {
      const tc = parseClock(g.clock)!;
      const ms: [number, number] = [...g.ms];
      ms[idx(mover)] = ms[idx(mover)] - (Date.now() - turnStart.current) + tc.inc;
      next.ms = ms; next.clocks.push(Math.round(ms[idx(mover)] / 1000));
    }
    turnStart.current = Date.now();
    setG(next); kv.set('active', next);
    if (ch.isGameOver()) {
      const mate = ch.isCheckmate();
      const winner = mate ? mover : null;
      finish(next, winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2',
        mate ? (winner === g.me ? 'Checkmate. You won!' : 'Checkmate. You lost.') : 'Draw.');
    }
  }

  // Bot's turn.
  useEffect(() => {
    if (!g || !set || over || turn === g.me || thinking.current) return;
    thinking.current = true;
    const t0 = Date.now(), fen = c.fen();
    botMove(fen, g.level, getEngine(set.engine), g.ucis.length, g.bot).then(async uci => {
      const wait = 500 + Math.random() * 900 - (Date.now() - t0);
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      thinking.current = false;
      if (uci && chessOf(g.startFen, g.ucis).fen() === fen) play(uci);
    });
  }, [g, set, over]);

  // Clock tick and flag.
  useEffect(() => {
    if (!g?.ms || over) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (left(turn) <= 0) finish(g, turn === 'w' ? '0-1' : '1-0', turn === g.me ? 'You ran out of time.' : 'The bot ran out of time. You won!');
    }, 200);
    return () => clearInterval(t);
  });

  async function start(s: Settings) {
    const from = await kv.get<StartFrom | null>('startFrom', null);
    await kv.set('startFrom', null);
    const me: Color = from ? from.me : s.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : s.color;
    const tc = parseClock(s.clock);
    const a: Active = { level: s.botLevel, me, clock: s.clock, practice: s.practice, ucis: [], ms: tc ? [tc.ms, tc.ms] : null, clocks: [], bot: { lastBlunderPly: -99 },
      startFen: from?.fen ?? DEFAULT_POSITION, label: from?.label, jump: from?.jump, drill: from?.drill, check: s.blunderCheck };
    saveSettings(s); getEngine(s.engine).newGame();
    turnStart.current = Date.now(); ending.current = false; setOver(null); setG(a); kv.set('active', a);
  }

  function takeback() {
    if (!g || over) return;
    getEngine(set!.engine).cancel(); thinking.current = false;
    const n = turn === g.me ? 2 : 1;
    const next = { ...g, ucis: g.ucis.slice(0, Math.max(0, g.ucis.length - n)), clocks: g.clocks.slice(0, Math.max(0, g.clocks.length - n)) };
    setG(next); kv.set('active', next);
  }

  if (!set) return <main />;
  if (!g) return <Setup s={set} onStart={start} />;

  const them: Color = g.me === 'w' ? 'b' : 'w';
  const clock = (col: Color) => g.ms && <div class={`clock ${turn === col && !over ? 'on' : ''} ${left(col) < 30000 ? 'low' : ''}`}>{fmt(left(col))}</div>;
  return <main>
    {g.label && <p class="muted" style="margin:0 0 4px">{g.label}</p>}
    <div class="row" style="margin-bottom:6px"><b>{botName(g.level)}</b>{clock(them)}</div>
    <Board fen={c.fen()} orientation={g.me === 'w' ? 'white' : 'black'} canMove={!over && turn === g.me && !pending}
      key={boardKey} lastMove={g.ucis.at(-1)} onMove={u => {
        if (/[18]$/.test(u.slice(2, 4)) && c.get(u.slice(0, 2) as never)?.type === 'p') return setPromo(u); // choose the piece first
        submit(u);
      }} />
    <div class="row" style="margin-top:6px"><b>You</b>{clock(g.me)}</div>
    {pending && <div class="card" style="border:1px solid var(--orange)">
      <b>Before you play {(() => { try { return new Chess(c.fen()).move({ from: pending.slice(0, 2), to: pending.slice(2, 4), promotion: pending[4] || 'q' }).san; } catch { return pending; } })()}:</b>
      {['Their checks after my move?', 'Their captures after my move?', 'Their threats after my move?'].map((t, k) =>
        <label style="color:var(--text);margin:6px 0"><input type="checkbox" style="width:auto;margin-right:8px" checked={ticks[k]}
          onChange={() => setTicks(ticks.map((v, j) => (j === k ? !v : v)))} />{t}</label>)}
      <div class="row" style="margin-top:8px">
        <button class="primary" disabled={!ticks.every(Boolean)} onClick={() => { const u = pending; setPending(null); play(u); }}>Play it</button>
        <button onClick={() => { setPending(null); setBoardKey(boardKey + 1); }}>Change move</button>
      </div>
      <div class="row" style="margin-top:8px">
        <button onClick={() => { const u = pending; setPending(null); play(u); }}>Skip check, play</button>
        <button onClick={() => { const u = pending; setPending(null); const n = { ...g, check: false }; play(u, n); }}>Turn off this game</button>
      </div></div>}
    {promo && <div class="sheet"><div>
      <b>Promote to</b>
      <div class="grid2" style="margin-top:10px">{(['q', 'r', 'b', 'n'] as const).map(p =>
        <button class="big" onClick={() => { const u = promo + p; setPromo(null); submit(u); }}>{{ q: '♛ Queen', r: '♜ Rook', b: '♝ Bishop', n: '♞ Knight' }[p]}</button>)}</div>
      <button style="width:100%;margin-top:10px" onClick={() => { setPromo(null); setBoardKey(boardKey + 1); }}>Cancel</button>
    </div></div>}
    {over ? <div class="card">
      <b>{over.text}</b>
      <div class="row" style="margin-top:10px">
        <a class="btn" href={`#/review/${over.id}`} style="text-align:center"><button class="primary" style="width:100%">Review game</button></a>
        <button onClick={() => { setG(null); setOver(null); }}>New game</button>
      </div>
    </div> : <div class="row" style="margin-top:10px">
      {g.practice && <button onClick={takeback} disabled={!g.ucis.length}>Take back</button>}
      <button onClick={() => confirm('Resign this game?') && finish(g, g.me === 'w' ? '0-1' : '1-0', 'You resigned.')}>Resign</button>
    </div>}
    <p class="muted">{over ? '' : turn === g.me ? 'Your move. Check their checks, captures and threats first.' : 'Bot is thinking…'}</p>
  </main>;
}

function Setup({ s, onStart }: { s: Settings; onStart: (s: Settings) => void }) {
  const [v, setV] = useState(s);
  const [from, setFrom] = useState<StartFrom | null>(null);
  useEffect(() => { kv.get<StartFrom | null>('startFrom', null).then(f => { setFrom(f); if (f?.level !== undefined) setV(x => ({ ...x, botLevel: f.level! })); }); }, []);
  return <main>
    <h1>New game</h1>
    {from && <div class="card"><b>Starting from a position</b><div class="muted">{from.label}. You play {from.me === 'w' ? 'White' : 'Black'}.</div>
      <button style="margin-top:8px" onClick={() => { kv.set('startFrom', null); setFrom(null); }}>Start from the beginning instead</button></div>}
    <label>Opponent</label>
    <select value={String(v.botLevel)} onChange={e => { const x = (e.target as HTMLSelectElement).value; setV({ ...v, botLevel: x === 'max' ? 'max' : Number(x) }); }}>
      {LEVELS.map(l => <option value={String(l)}>{botName(l)}</option>)}
    </select>
    {!from && <><label>Your colour</label>
    <select value={v.color} onChange={e => setV({ ...v, color: (e.target as HTMLSelectElement).value as Settings['color'] })}>
      <option value="random">Random</option><option value="w">White</option><option value="b">Black</option>
    </select></>}
    <label>Clock (minutes + seconds added per move)</label>
    <select value={v.clock} onChange={e => setV({ ...v, clock: (e.target as HTMLSelectElement).value })}>
      {CLOCKS.map(k => <option value={k}>{k === 'none' ? 'No clock' : k}</option>)}
    </select>
    <label><input type="checkbox" style="width:auto" checked={v.practice} onChange={e => setV({ ...v, practice: (e.target as HTMLInputElement).checked })} /> Practice game (takebacks allowed)</label>
    <label><input type="checkbox" style="width:auto" checked={v.blunderCheck} onChange={e => setV({ ...v, blunderCheck: (e.target as HTMLInputElement).checked })} /> Blunder-check prompt before each move</label>
    <button class="primary big" style="width:100%;margin-top:14px" onClick={() => onStart(v)}>Start</button>
  </main>;
}

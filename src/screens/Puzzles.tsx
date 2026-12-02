// Puzzle trainer: mixed, by phase, by theme, your own mistakes, speed run, and opening puzzles.
import { useEffect, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Solver } from '../ui/Solver';
import { getEngine } from '../lib/engine';
import { winPct } from '../lib/evals';
import { loadSettings } from '../lib/settings';
import { TAG_TEXT, type Tag } from '../lib/review';
import {
  THEMES, ideaFor, loadStats, mistakePuzzles, pickCoursePuzzle, pickPuzzle, recordAttempt, recordMistake, solverOf,
  type CourseKey, type Puzzle, type Stats,
} from '../lib/puzzles';
import { kv } from '../lib/db';

const COURSE_NAME: Record<string, string> = { london: 'London System', carokann: 'Caro-Kann', slav: 'Slav setup' };

export function Puzzles({ mode }: { mode?: string }) {
  return mode ? <Session mode={mode} key={mode} /> : <Menu />;
}

function Menu() {
  const [s, setS] = useState<Stats | null>(null);
  const [mist, setMist] = useState({ due: 0, total: 0 });
  const [theme, setTheme] = useState('fork');
  useEffect(() => { loadStats().then(setS); mistakePuzzles().then(m => setMist({ due: m.due.length, total: m.total })); }, []);
  const go = (m: string) => { location.hash = `#/puzzles/${m}`; };
  return <main>
    <h1>Puzzles</h1>
    <div class="card row"><div>Your puzzle rating <b style="font-size:20px">{s?.rating ?? '…'}</b></div>
      <div class="muted" style="text-align:right">{s?.n ?? 0} solved or tried</div></div>
    <button class="primary big" style="width:100%" onClick={() => go('mixed')}>Mixed puzzles</button>
    <h2>By phase</h2>
    <div class="row">{['opening', 'middlegame', 'endgame'].map(p => <button onClick={() => go(`theme:${p}`)}>{THEMES[p]}</button>)}</div>
    <h2>By theme</h2>
    <div class="row"><select value={theme} onChange={e => setTheme((e.target as HTMLSelectElement).value)}>
      {Object.entries(THEMES).filter(([k]) => !['opening', 'middlegame', 'endgame'].includes(k)).map(([k, v]) =>
        <option value={k}>{v}{s?.themes[k] ? ` (${s.themes[k].r})` : ''}</option>)}
    </select><button style="flex:0 0 auto" onClick={() => go(`theme:${theme}`)}>Start</button></div>
    <h2>More</h2>
    <div class="grid2">
      <button onClick={() => go('mistakes')} disabled={!mist.due}>My mistakes<div class="muted">{mist.due} due · {mist.total} total</div></button>
      <button onClick={() => go('rush')}>Speed run<div class="muted">Best: {s?.rushBest ?? 0}</div></button>
    </div>
    <p class="muted">Opening puzzles are in Learn, inside each opening course.</p>
  </main>;
}

function Session({ mode }: { mode: string }) {
  const [p, setP] = useState<Puzzle | null>(null);
  const [left, setLeft] = useState<Puzzle[] | null>(null); // queue for "mistakes"
  const [result, setResult] = useState<{ ok: boolean; delta: number } | null>(null);
  const [rush, setRush] = useState({ score: 0, strikes: 0, rating: 400 });
  const [empty, setEmpty] = useState(false);
  const isRush = mode === 'rush', isMist = mode === 'mistakes';

  async function next(r = rush) {
    setResult(null);
    const st = await loadStats();
    let q: Puzzle | null = null;
    if (isMist) {
      const queue = left ?? (await mistakePuzzles()).due;
      q = queue[0] ?? null; setLeft(queue.slice(1));
    } else if (mode.startsWith('course:')) q = await pickCoursePuzzle(mode.slice(7) as CourseKey, st.rating, st.seen);
    else q = await pickPuzzle(isRush ? r.rating : st.rating, mode.startsWith('theme:') ? mode.slice(6) : undefined, st.seen);
    setEmpty(!q); setP(q);
  }
  useEffect(() => { next(); }, []);

  async function done(ok: boolean) {
    if (!p) return;
    if (isMist) { await recordMistake(p.id, ok); setResult({ ok, delta: 0 }); return; }
    const delta = await recordAttempt(p, ok);
    if (isRush) {
      const r = { score: rush.score + (ok ? 1 : 0), strikes: rush.strikes + (ok ? 0 : 1), rating: rush.rating + (ok ? 60 : 0) };
      setRush(r);
      if (r.strikes >= 3) { const st = await loadStats(); if (r.score > st.rushBest) await kv.set('puzzleStats', { ...st, rushBest: r.score }); }
    }
    setResult({ ok, delta });
  }

  // For your own mistakes, any move nearly as good as Stockfish's best also counts.
  async function accept(fen: string, uci: string) {
    const eng = getEngine((await loadSettings()).engine);
    const best = winPct((await eng.analyse(fen, { depth: 12 }))[0] ?? {});
    const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    const after = c.isCheckmate() ? 100 : 100 - winPct((await eng.analyse(c.fen(), { depth: 12 }))[0] ?? {});
    return after >= best - 5;
  }

  const title = isMist ? 'My mistakes' : isRush ? 'Speed run' : mode.startsWith('course:') ? `${COURSE_NAME[mode.slice(7)]} puzzles`
    : mode.startsWith('theme:') ? THEMES[mode.slice(6)] ?? 'Puzzles' : 'Mixed puzzles';
  if (empty) return <main><h1>{title}</h1><p class="muted">{isMist ? 'No mistake puzzles due. Review more games, or come back tomorrow.' : 'No puzzles found here yet.'}</p>
    <a href="#/puzzles"><button>Back</button></a></main>;
  if (!p) return <main><h1>{title}</h1><p class="muted">Loading…</p></main>;
  const me = solverOf(p);
  const rushOver = isRush && rush.strikes >= 3;

  return <main>
    <div class="row"><h1 style="margin:4px 0">{title}</h1>
      <div class="muted" style="text-align:right">{isRush ? `Score ${rush.score} · ${'✗'.repeat(rush.strikes)}` : p.rating ? `Rated ${p.rating}` : ''}</div></div>
    <p class="muted" style="margin:0 0 6px">{me === 'w' ? 'White' : 'Black'} to move{isMist ? ': find the move you missed in your game.' : ' after their move.'}</p>
    <Solver fen={p.fen} line={p.moves} me={me} onDone={done} accept={isMist ? accept : undefined} />
    {result && <div class="card">
      <b class={result.ok ? 'lbl-best' : 'lbl-blunder'}>{result.ok ? 'Solved!' : 'Not solved this time.'}</b>
      {result.delta !== 0 && <span class="muted"> Rating {result.delta > 0 ? '+' : ''}{result.delta}</span>}
      <p style="margin:6px 0 0">{isMist ? TAG_TEXT[p.themes[0] as Tag] : ideaFor(p)}</p>
      {rushOver ? <p><b>Run over: {rush.score} solved.</b></p> : null}
      <div class="row" style="margin-top:10px">
        {rushOver ? <button class="primary" onClick={() => { const r = { score: 0, strikes: 0, rating: 400 }; setRush(r); next(r); }}>Try again</button>
          : <button class="primary" onClick={() => next()}>Next</button>}
        <a href="#/puzzles"><button style="width:100%">Back</button></a>
      </div>
    </div>}
  </main>;
}

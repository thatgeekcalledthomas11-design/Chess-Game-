// Game review: analyses the game once, then shows every move with arrows (your move vs the best move,
// their punishing reply, the best line step by step), explanations, key moments, and a live engine panel.
import { useEffect, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board, type Brush } from '../ui/Board';
import { Solver } from '../ui/Solver';
import { EnginePanel, useEngineLines } from '../ui/EnginePanel';
import { evalCache, games, kv, type Game } from '../lib/db';
import { getEngine } from '../lib/engine';
import { loadSettings } from '../lib/settings';
import { REVIEW_VERSION, reviewGame, TAG_TEXT, type MoveReview } from '../lib/review';
import { leftBook } from '../lib/book';
import { acceptNearBest } from '../lib/puzzles';
import { uciMove } from '../lib/chessutil';

const LABEL: Record<string, string> = { blunder: 'Blunder ??', mistake: 'Mistake ?', inaccuracy: 'Inaccuracy ?!', best: 'Best move', only: 'Only move !', good: 'Good' };
const SYM: Record<string, string> = { blunder: '??', mistake: '?', inaccuracy: '?!', only: '!' };
const BAD = ['blunder', 'mistake', 'inaccuracy'];
type View = { kind: 'after' } | { kind: 'compare' } | { kind: 'reply' } | { kind: 'line'; k: number };
type Arrow = { uci: string; brush: Brush };
const moveNo = (m: MoveReview) => `${Math.ceil(m.ply / 2)}${m.color === 'w' ? '.' : '...'}`;

export function Review({ id }: { id: string }) {
  const [g, setG] = useState<Game | null>(null);
  const [prog, setProg] = useState<[number, number] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => { (async () => {
    const game = await games.get(id);
    if (!game) return setErr('Game not found.');
    setG(game);
    if (game.review && game.review.version >= REVIEW_VERSION) return;
    const s = await loadSettings();
    try {
      const review = await reviewGame(game.startFen, game.ucis, getEngine(s.engine), {
        myColor: game.myColor, cache: evalCache, onProgress: (a, b) => setProg([a, b]),
      });
      const done = { ...game, review };
      await games.put(done); setG(done); setProg(null);
    } catch (e) { setErr('Analysis failed: ' + (e as Error).message); }
  })(); }, [id]);

  if (err) return <main><p>{err}</p></main>;
  if (!g) return <main />;
  if (!g.review || g.review.version < REVIEW_VERSION) return <main><h1>Reviewing…</h1>
    <p class="muted">Stockfish is checking every move{g.review ? ' with the new, more detailed review' : ''}. This runs on your phone and takes about a minute.</p>
    <div class="bar"><div style={{ width: `${prog ? (100 * prog[0]) / prog[1] : 2}%` }} /></div></main>;
  return <ReviewView g={g} />;
}

function ReviewView({ g }: { g: Game }) {
  const r = g.review!;
  const [ply, setPly] = useState(0);
  const [view, setView] = useState<View>({ kind: 'after' });
  const [engineOn, setEngineOn] = useState(false);
  const [guess, setGuess] = useState<number | null | 'off'>(null); // null = guessing, number = guessed ply
  const [retry, setRetry] = useState<MoveReview | null>(null);
  useEffect(() => { kv.get<string[]>('guessed', []).then(l => { if (l.includes(g.id)) setGuess('off'); }); }, []);

  const fens = [g.startFen];
  { const c = new Chess(g.startFen); g.ucis.forEach(u => { uciMove(c, u); fens.push(c.fen()); }); }
  const m: MoveReview | undefined = r.moves[ply - 1];
  const bad = !!m && BAD.includes(m.label);
  const go = (p: number) => {
    const n = Math.max(0, Math.min(r.moves.length, p));
    setPly(n);
    const nm = r.moves[n - 1];
    setView(nm && BAD.includes(nm.label) ? { kind: 'compare' } : { kind: 'after' }); // bad moves open on the comparison
  };

  // What the board shows for the current move and view.
  let fen = fens[ply], last: string | undefined = m?.uci, arrows: Arrow[] = [], caption = "";
  if (m && view.kind === 'compare') {
    fen = m.fenBefore; last = undefined;
    arrows = [{ uci: m.uci, brush: 'red' }, { uci: m.bestUci, brush: 'green' }];
    caption = `Red: what you played (${m.san}). Green: the best move (${m.bestSan}).`;
  } else if (m && view.kind === 'reply' && m.replyUci) {
    arrows = [{ uci: m.replyUci, brush: 'red' }];
    caption = `Their best answer: ${m.replyLine.join(' ')}`;
  } else if (m && view.kind === 'line') {
    const c = new Chess(m.fenBefore);
    m.bestPv.slice(0, view.k).forEach(u => uciMove(c, u));
    fen = c.fen(); last = view.k ? m.bestPv[view.k - 1] : undefined;
    const nextUci = m.bestPv[view.k];
    if (nextUci) arrows = [{ uci: nextUci, brush: 'green' }];
    caption = `Best line, move ${view.k} of ${Math.min(m.bestPv.length, 8)}: ${m.bestLine.slice(0, view.k + 1).join(' ')}`;
  } else if (m && m.uci !== m.bestUci && m.label !== 'good') {
    arrows = [{ uci: m.bestUci, brush: 'paleGreen' }];
  }
  const lines = useEngineLines(fen, engineOn);
  if (engineOn && lines) arrows = lines.map((l, i) => ({ uci: l.uci, brush: (['green', 'blue', 'paleBlue'] as Brush[])[i] }));

  const mine = r.moves.filter(x => x.color === g.myColor);
  const count = (l: string) => mine.filter(x => x.label === l).length;
  const key = mine.filter(x => ['blunder', 'mistake'].includes(x.label)).sort((a, b) => (b.winBefore - b.winAfter) - (a.winBefore - a.winAfter)).slice(0, 3);
  const worst = key[0];
  const hide = guess === null; // guessing: hide verdicts
  const phases = (['opening', 'middlegame', 'endgame'] as const).map(p => {
    const xs = mine.filter(x => x.phase === p);
    return [p, xs.length ? Math.round(xs.reduce((a, x) => a + x.accuracy, 0) / xs.length) : null] as const;
  });
  const lb = leftBook(g.startFen, g.ucis, g.myColor);
  const finishGuess = (p: number | 'skip') => { setGuess(p === 'skip' ? 'off' : p); kv.get<string[]>('guessed', []).then(l => kv.set('guessed', [...l, g.id])); };

  return <main>
    <div class="row muted"><span>{g.white} vs {g.black}</span><span style="text-align:right">{g.result}</span></div>
    {hide && <div class="card" style="border:1px solid var(--blue)"><b>Guess first</b>
      <p class="muted" style="margin:4px 0 8px">Before Stockfish tells you: tap the move in the list below where you think you went most wrong.</p>
      <button onClick={() => finishGuess('skip')}>Skip and show the review</button></div>}
    {typeof guess === 'number' && worst && <div class="card">
      <b class={guess === worst.ply ? 'lbl-best' : 'lbl-mistake'}>{guess === worst.ply ? 'Spot on!' : 'Not quite.'}</b>
      <span class="muted"> You picked {moveNo(r.moves[guess - 1])} {r.moves[guess - 1].san}. The biggest mistake was {moveNo(worst)} {worst.san}.</span></div>}

    <Board fen={fen} orientation={g.myColor === 'w' ? 'white' : 'black'} lastMove={last} arrows={hide ? [] : arrows} />
    {!hide && <Graph wins={r.whiteWins} ply={ply} onPick={go} flip={g.myColor === 'b'} marks={key.map(k => k.ply)} />}
    <div class="row" style="margin:8px 0">
      <button onClick={() => go(0)}>⏮</button><button onClick={() => go(ply - 1)}>◀</button>
      <button onClick={() => go(ply + 1)}>▶</button><button onClick={() => go(r.moves.length)}>⏭</button>
      <button class={engineOn ? 'primary' : ''} onClick={() => setEngineOn(!engineOn)} style="flex:0 0 auto">⚙︎</button>
    </div>
    {engineOn && <EnginePanel fen={fen} lines={lines} />}

    {m && !hide && <div class="card">
      <b>{moveNo(m)} {m.san}</b> <span class={`lbl-${m.label}`}>{LABEL[m.label]}</span>
      {m.tag && <span class="pill" style="margin-left:6px">{TAG_TEXT[m.tag]}</span>}
      <p style="margin:6px 0 0">{m.explain ?? (m.uci === m.bestUci ? 'Stockfish agrees.' : `Best was ${m.bestSan}: ${m.bestLine.slice(0, 5).join(' ')}`)}</p>
      {caption && <p class="muted" style="margin:6px 0 0">{caption}</p>}
      {m.uci !== m.bestUci && <div class="row" style="margin-top:8px;flex-wrap:wrap">
        <button class={view.kind === 'compare' ? 'primary' : ''} onClick={() => setView({ kind: 'compare' })}>Compare</button>
        {m.replyUci && <button class={view.kind === 'reply' ? 'primary' : ''} onClick={() => setView({ kind: 'reply' })}>Their reply</button>}
        <button class={view.kind === 'line' ? 'primary' : ''} onClick={() => setView({ kind: 'line', k: view.kind === 'line' ? Math.min(view.k + 1, Math.min(m.bestPv.length, 8)) : 0 })}>
          {view.kind === 'line' ? 'Next ▶' : 'Best line'}</button>
        {bad && <button onClick={() => setRetry(m)}>Try it</button>}
      </div>}
    </div>}

    {!hide && <div class="card">
      <div class="row"><div>Your accuracy <b>{Math.round((g.myColor === 'w' ? r.accuracy.w : r.accuracy.b) ?? 0)}%</b></div>
        <div class="muted" style="text-align:right">
          <span class="lbl-blunder">{count('blunder')} blunder{count('blunder') === 1 ? '' : 's'}</span> · <span class="lbl-mistake">{count('mistake')} mistake{count('mistake') === 1 ? '' : 's'}</span> · <span class="lbl-inaccuracy">{count('inaccuracy')} inacc.</span>
        </div></div>
      <div class="row muted" style="margin-top:6px;font-size:14px">{phases.map(([p, a]) => <span>{p[0].toUpperCase() + p.slice(1)}: <b style="color:var(--text)">{a ?? '–'}{a !== null ? '%' : ''}</b></span>)}</div>
    </div>}
    {!hide && lb && <div class="card" onClick={() => go(lb.ply)} style="cursor:pointer">
      <b>Opening</b><p class="muted" style="margin:4px 0 0">Move {Math.ceil(lb.ply / 2)}: you left your {lb.course} course with {r.moves[lb.ply - 1].san}. The course plays {lb.bookSan}.</p></div>}
    {!hide && key.length > 0 && <><h2>Key moments</h2>{key.map(k =>
      <div class="card" onClick={() => go(k.ply)} style="cursor:pointer">
        <b>{moveNo(k)} {k.san}</b> <span class={`lbl-${k.label}`}>{LABEL[k.label]}</span>
        {k.tag && <span class="pill" style="margin-left:6px">{TAG_TEXT[k.tag]}</span>}
        <p class="muted" style="margin:6px 0 0">{k.explain}</p>
      </div>)}</>}

    <h2>Moves</h2>
    <div class="moves">{pairs(r.moves).map(([w, b], k) => {
      const cell = (x?: MoveReview) => x
        ? <div class={`mv ${x.ply === ply ? 'cur' : ''}`} onClick={() => hide ? (x.color === g.myColor && (finishGuess(x.ply), go(x.ply))) : go(x.ply)}>
            {x.san}{!hide && <span class={`lbl-${x.label}`}>{SYM[x.label] ?? ''}</span>}</div>
        : <div />;
      return <><div class="muted">{k + 1}.</div>{cell(w)}{cell(b)}</>;
    })}</div>

    {retry && <div class="sheet" onClick={e => e.target === e.currentTarget && setRetry(null)}><div>
      <b>Find the better move</b><p class="muted" style="margin:4px 0 8px">You played {moveNo(retry)} {retry.san}. Any move nearly as good as Stockfish's best counts.</p>
      <Solver fen={retry.fenBefore} line={[retry.bestUci]} me={retry.color} accept={acceptNearBest}
        onDone={ok => setTimeout(() => alert(ok ? 'Correct!' : `The best move was ${retry.bestSan}.`), 300)} />
      <button style="width:100%;margin-top:8px" onClick={() => setRetry(null)}>Close</button>
    </div></div>}
  </main>;
}

/** Groups moves into numbered White/Black pairs. */
function pairs(ms: MoveReview[]): [MoveReview?, MoveReview?][] {
  const list: (MoveReview | undefined)[] = ms[0]?.color === 'b' ? [undefined, ...ms] : ms;
  const out: [MoveReview?, MoveReview?][] = [];
  for (let i = 0; i < list.length; i += 2) out.push([list[i], list[i + 1]]);
  return out;
}

/** Win-chance graph across the game (from your side), with your key mistakes marked. Tap to jump. */
function Graph({ wins, ply, onPick, flip, marks }: { wins: number[]; ply: number; onPick: (p: number) => void; flip: boolean; marks: number[] }) {
  const W = 300, H = 60, n = Math.max(1, wins.length - 1);
  const y = (w: number) => H - ((flip ? 100 - w : w) / 100) * H;
  const pts = wins.map((w, i) => `${(i / n) * W},${y(w)}`).join(' ');
  return <svg viewBox={`0 0 ${W} ${H}`} style="width:100%;height:64px;margin-top:8px;background:#1e1d1a;border-radius:8px"
    onClick={e => { const b = (e.currentTarget as SVGElement).getBoundingClientRect(); onPick(Math.round(((e.clientX - b.left) / b.width) * n)); }}>
    <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#3a3733" />
    <polygon points={`0,${H} ${pts} ${W},${H}`} fill="rgba(232,230,227,.18)" />
    <polyline points={pts} fill="none" stroke="#e8e6e3" stroke-width="1.5" />
    {marks.map(p => <circle cx={(p / n) * W} cy={y(wins[p])} r="3.5" fill="#d64f4f" />)}
    <line x1={(ply / n) * W} x2={(ply / n) * W} y1="0" y2={H} stroke="#629924" stroke-width="2" />
  </svg>;
}

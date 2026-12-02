// Game review: analyses the game once, then shows ratings, explanations and key moments.
import { useEffect, useState } from 'preact/hooks';
import { Chess } from 'chess.js';
import { Board } from '../ui/Board';
import { evalCache, games, type Game } from '../lib/db';
import { getEngine } from '../lib/engine';
import { loadSettings } from '../lib/settings';
import { reviewGame, TAG_TEXT, type MoveReview } from '../lib/review';
import { leftBook } from '../lib/book';

const LABEL: Record<string, string> = { blunder: 'Blunder ??', mistake: 'Mistake ?', inaccuracy: 'Inaccuracy ?!', best: 'Best', only: 'Only move !', good: 'Good' };
const SYM: Record<string, string> = { blunder: '??', mistake: '?', inaccuracy: '?!', only: '!' };

export function Review({ id }: { id: string }) {
  const [g, setG] = useState<Game | null>(null);
  const [prog, setProg] = useState<[number, number] | null>(null);
  const [ply, setPly] = useState(0);
  const [err, setErr] = useState('');

  useEffect(() => { (async () => {
    const game = await games.get(id);
    if (!game) return setErr('Game not found.');
    setG(game);
    if (game.review) return;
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
  const r = g.review;
  if (!r) return <main><h1>Reviewing…</h1>
    <p class="muted">Stockfish is checking every move. This runs on your phone and takes about a minute.</p>
    <div class="bar"><div style={{ width: `${prog ? (100 * prog[0]) / prog[1] : 2}%` }} /></div></main>;

  const c = new Chess(g.startFen);
  const fens = [c.fen()];
  g.ucis.forEach(u => { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); fens.push(c.fen()); });
  const m: MoveReview | undefined = r.moves[ply - 1];
  const mine = r.moves.filter(x => x.color === g.myColor);
  const count = (l: string) => mine.filter(x => x.label === l).length;
  const key = [...mine].filter(x => ['blunder', 'mistake'].includes(x.label))
    .sort((a, b) => (b.winBefore - b.winAfter) - (a.winBefore - a.winAfter)).slice(0, 3);
  const bad = m && ['blunder', 'mistake', 'inaccuracy'].includes(m.label);
  const go = (p: number) => setPly(Math.max(0, Math.min(r.moves.length, p)));

  return <main>
    <div class="row muted"><span>{g.white} vs {g.black}</span><span style="text-align:right">{g.result}</span></div>
    <Board fen={fens[ply]} orientation={g.myColor === 'w' ? 'white' : 'black'} lastMove={m?.uci}
      arrows={bad ? [{ uci: m!.bestUci, brush: 'green' }] : []} />
    <Graph wins={r.whiteWins} ply={ply} onPick={go} flip={g.myColor === 'b'} />
    <div class="row" style="margin:8px 0">
      <button onClick={() => go(0)}>⏮</button><button onClick={() => go(ply - 1)}>◀</button>
      <button onClick={() => go(ply + 1)}>▶</button><button onClick={() => go(r.moves.length)}>⏭</button>
    </div>
    {m && <div class="card">
      <b>{Math.ceil(m.ply / 2)}{m.color === 'w' ? '.' : '...'} {m.san}</b>{' '}
      <span class={`lbl-${m.label}`}>{LABEL[m.label]}</span>
      {m.tag && <div style="margin-top:4px"><span class="pill">{TAG_TEXT[m.tag]}</span></div>}
      <p style="margin:6px 0 0">{m.explain ?? (bad ? `Best was ${m.bestSan}: ${m.bestLine.slice(0, 5).join(' ')}` : '')}</p>
    </div>}
    <div class="card">
      <div class="row"><div>Your accuracy <b>{Math.round((g.myColor === 'w' ? r.accuracy.w : r.accuracy.b) ?? 0)}%</b></div>
        <div class="muted" style="text-align:right">
          <span class="lbl-blunder">{count('blunder')} blunder{count('blunder') === 1 ? '' : 's'}</span> · <span class="lbl-mistake">{count('mistake')} mistake{count('mistake') === 1 ? '' : 's'}</span> · <span class="lbl-inaccuracy">{count('inaccuracy')} inacc.</span>
        </div></div>
    </div>
    {(() => { const lb = leftBook(g.startFen, g.ucis, g.myColor); return lb && <div class="card" onClick={() => go(lb.ply)} style="cursor:pointer">
      <b>Opening</b><p class="muted" style="margin:4px 0 0">Move {Math.ceil(lb.ply / 2)}: you left your {lb.course} course with {r.moves[lb.ply - 1].san}. The course plays {lb.bookSan}.</p></div>; })()}
    {key.length > 0 && <><h2>Key moments</h2>{key.map(k =>
      <div class="card" onClick={() => go(k.ply)} style="cursor:pointer">
        <b>{Math.ceil(k.ply / 2)}. {k.san}</b> <span class={`lbl-${k.label}`}>{LABEL[k.label]}</span>
        {k.tag && <span class="pill" style="margin-left:6px">{TAG_TEXT[k.tag]}</span>}
        <p class="muted" style="margin:6px 0 0">{k.explain}</p>
      </div>)}</>}
    <h2>Moves</h2>
    <div class="moves">{pairs(r.moves).map(([w, b], k) => {
      const cell = (x?: MoveReview) => x
        ? <div class={`mv ${x.ply === ply ? 'cur' : ''}`} onClick={() => go(x.ply)}>{x.san}<span class={`lbl-${x.label}`}>{SYM[x.label] ?? ''}</span></div>
        : <div />;
      return <><div class="muted">{k + 1}.</div>{cell(w)}{cell(b)}</>;
    })}</div>
  </main>;
}

/** Groups moves into numbered White/Black pairs. */
function pairs(ms: MoveReview[]): [MoveReview?, MoveReview?][] {
  const list: (MoveReview | undefined)[] = ms[0]?.color === 'b' ? [undefined, ...ms] : ms;
  const out: [MoveReview?, MoveReview?][] = [];
  for (let i = 0; i < list.length; i += 2) out.push([list[i], list[i + 1]]);
  return out;
}

/** Win-chance graph across the game (from your side). Tap to jump. */
function Graph({ wins, ply, onPick, flip }: { wins: number[]; ply: number; onPick: (p: number) => void; flip: boolean }) {
  const W = 300, H = 60, n = Math.max(1, wins.length - 1);
  const pts = wins.map((w, i) => `${(i / n) * W},${H - ((flip ? 100 - w : w) / 100) * H}`).join(' ');
  return <svg viewBox={`0 0 ${W} ${H}`} style="width:100%;height:64px;margin-top:8px;background:#1e1d1a;border-radius:8px"
    onClick={e => { const b = (e.currentTarget as SVGElement).getBoundingClientRect(); onPick(Math.round(((e.clientX - b.left) / b.width) * n)); }}>
    <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#3a3733" />
    <polygon points={`0,${H} ${pts} ${W},${H}`} fill="rgba(232,230,227,.18)" />
    <polyline points={pts} fill="none" stroke="#e8e6e3" stroke-width="1.5" />
    <line x1={(ply / n) * W} x2={(ply / n) * W} y1="0" y2={H} stroke="#629924" stroke-width="2" />
  </svg>;
}

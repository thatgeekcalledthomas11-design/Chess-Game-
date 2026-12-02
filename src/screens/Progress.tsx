// Is training working? Puzzle ratings, game accuracy over time, blunders per game, weaknesses, courses and drills.
import { useEffect, useState } from 'preact/hooks';
import { games, kv, type Game } from '../lib/db';
import { THEMES, loadStats, type Stats } from '../lib/puzzles';
import { TAG_TEXT, type Tag } from '../lib/review';
import { loadSrs } from '../lib/book';
import { COURSES } from '../content/openings';
import { DRILLS } from '../content/drills';

const acc = (g: Game) => (g.myColor === 'w' ? g.review!.accuracy.w : g.review!.accuracy.b) ?? 0;
const blunders = (g: Game) => g.review!.moves.filter(m => m.color === g.myColor && m.label === 'blunder').length;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function Progress() {
  const [rev, setRev] = useState<Game[]>([]);
  const [st, setSt] = useState<Stats | null>(null);
  const [learned, setLearned] = useState(0);
  const [passed, setPassed] = useState(0);
  useEffect(() => { (async () => {
    setRev((await games.all()).filter(g => g.review).reverse()); // oldest first
    setSt(await loadStats());
    setLearned(Object.keys(await loadSrs()).length);
    const w = await kv.get<Record<string, number>>('drillWins', {});
    setPassed(DRILLS.filter(d => (w[d.id] ?? 0) >= 3).length);
  })(); }, []);

  const last = rev.slice(-20);
  const pts = last.map((g, i) => `${last.length < 2 ? 150 : (i / (last.length - 1)) * 300},${70 - (acc(g) / 100) * 70}`).join(' ');
  const recent = rev.slice(-10), before = rev.slice(-20, -10);
  const tags: Partial<Record<Tag, number>> = {};
  for (const g of last) for (const m of g.review!.moves) if (m.color === g.myColor && m.tag && m.tag !== 'positional') tags[m.tag] = (tags[m.tag] ?? 0) + 1;
  const themes = Object.entries(st?.themes ?? {}).filter(([k, v]) => THEMES[k] && v.n >= 3).sort((a, b) => a[1].r - b[1].r);
  const totalLines = COURSES.reduce((a, c) => a + c.chapters.length, 0);

  return <main>
    <h1>Progress</h1>
    <div class="grid2">
      <div class="card"><div class="muted">Puzzle rating</div><b>{st?.rating ?? '…'}</b></div>
      <div class="card"><div class="muted">Speed run best</div><b>{st?.rushBest ?? 0}</b></div>
      <div class="card"><div class="muted">Opening lines learned</div><b>{learned}/{totalLines}</b></div>
      <div class="card"><div class="muted">Drills passed</div><b>{passed}/{DRILLS.length}</b></div>
    </div>
    <h2>Game accuracy (last {last.length} reviewed)</h2>
    <div class="card">{last.length < 2 ? <span class="muted">Review at least 2 games to see a trend.</span> :
      <svg viewBox="0 0 300 74" style="width:100%;height:90px"><line x1="0" x2="300" y1="35" y2="35" stroke="#3a3733" />
        <polyline points={pts} fill="none" stroke="#629924" stroke-width="2" /></svg>}
      {recent.length > 0 && <div class="muted">Last 10 games: {avg(recent.map(acc)).toFixed(0)}% accuracy, {avg(recent.map(blunders)).toFixed(1)} blunders per game
        {before.length > 0 && <> (before that: {avg(before.map(acc)).toFixed(0)}%, {avg(before.map(blunders)).toFixed(1)})</>}</div>}
    </div>
    <h2>Mistake types (last {last.length} games)</h2>
    <div class="card">{Object.keys(tags).length === 0 ? <span class="muted">None yet.</span> :
      (Object.entries(tags) as [Tag, number][]).sort((a, b) => b[1] - a[1]).map(([t, n]) =>
        <div class="row" style="padding:3px 0"><span>{TAG_TEXT[t]}</span><span class="muted" style="text-align:right">{n} total · {(n / last.length).toFixed(1)} per game</span></div>)}</div>
    <h2>Puzzle themes, weakest first</h2>
    <div class="card">{themes.length === 0 ? <span class="muted">Solve a few themed puzzles to see these.</span> :
      themes.map(([k, v]) => <a href={`#/puzzles/theme:${k}`} class="row" style="padding:3px 0;color:inherit;text-decoration:none">
        <span>{THEMES[k]}</span><span class="muted" style="text-align:right">{v.r} · {v.n} tried</span></a>)}</div>
  </main>;
}

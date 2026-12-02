// Launch pad: what's waiting, your top weaknesses, and a backup reminder.
import { useEffect, useState } from 'preact/hooks';
import { games, kv, type Game } from '../lib/db';
import { TAG_TEXT, type Tag } from '../lib/review';
import { loadSettings } from '../lib/settings';
import { dueCount } from '../lib/book';
import { loadStats, mistakePuzzles } from '../lib/puzzles';

/** Puzzle theme that trains each weakness. */
const PRACTISE: Record<Tag, string> = { 'hung-piece': 'hangingPiece', 'missed-threat': 'defensiveMove', 'missed-win': 'fork', 'missed-punish': 'hangingPiece', 'walked-into-tactic': 'fork', 'allowed-mate': 'mateIn2', positional: 'middlegame' };

/** Average "why" tags per game over your last 20 reviewed games. */
function weaknesses(gs: Game[]): [Tag, number][] {
  const rev = gs.filter(g => g.review).slice(0, 20);
  if (!rev.length) return [];
  const n: Partial<Record<Tag, number>> = {};
  for (const g of rev) for (const m of g.review!.moves)
    if (m.color === g.myColor && m.tag && m.tag !== 'positional') n[m.tag] = (n[m.tag] ?? 0) + 1;
  return (Object.entries(n) as [Tag, number][]).map(([t, k]) => [t, k / rev.length] as [Tag, number]).sort((a, b) => b[1] - a[1]).slice(0, 3);
}

export function Home() {
  const [gs, setGs] = useState<Game[]>([]);
  const [active, setActive] = useState(false);
  const [backupDue, setBackupDue] = useState(false);
  const [due, setDue] = useState({ lines: 0, mistakes: 0, rating: 0 });
  useEffect(() => { (async () => {
    const all = await games.all(); setGs(all);
    setActive(!!(await kv.get('active', null)));
    const s = await loadSettings();
    setBackupDue(all.length > 0 && Date.now() - s.lastBackup > 7 * 864e5);
    setDue({ lines: await dueCount(), mistakes: (await mistakePuzzles()).due.length, rating: (await loadStats()).rating });
  })(); }, []);
  const unreviewed = gs.filter(g => !g.review);
  const weak = weaknesses(gs);

  return <main>
    <div class="row"><h1>Chess Gym</h1><div style="text-align:right;flex:0 0 auto">
      <a href="#/time"><button aria-label="Time played">◷</button></a> <a href="#/settings"><button aria-label="Settings">⚙</button></a></div></div>
    <div class="grid2">
      <a href="#/play"><button class="primary big" style="width:100%">{active ? 'Continue game' : 'Play'}</button></a>
      <a href="#/jump"><button class="big" style="width:100%">Jump in</button></a>
      <a href="#/puzzles"><button class="big" style="width:100%">Puzzles<div class="muted">Rating {due.rating || '…'}</div></button></a>
      <a href="#/learn"><button class="big" style="width:100%">Openings</button></a>
      <a href="#/train"><button class="big" style="width:100%">Train<div class="muted">Drills & vision</div></button></a>
      <a href="#/progress"><button class="big" style="width:100%">Progress</button></a>
    </div>
    {due.lines > 0 && <a href="#/learn" style="color:inherit;text-decoration:none"><div class="card"><b>{due.lines} opening line{due.lines > 1 ? 's' : ''} due for review</b>
      <div class="muted">A minute or two keeps them fresh.</div></div></a>}
    {due.mistakes > 0 && <a href="#/puzzles/mistakes" style="color:inherit;text-decoration:none"><div class="card"><b>{due.mistakes} puzzle{due.mistakes > 1 ? 's' : ''} from your own mistakes</b>
      <div class="muted">Find the moves you missed in your games.</div></div></a>}
    {unreviewed.length > 0 && <a href={`#/review/${unreviewed[0].id}`} style="color:inherit;text-decoration:none">
      <div class="card"><b>{unreviewed.length} game{unreviewed.length > 1 ? 's' : ''} waiting for review</b>
        <div class="muted">Tap to review the latest one.</div></div></a>}
    <h2>Your top weaknesses</h2>
    <div class="card">
      {weak.length === 0 ? <span class="muted">Review a few games to see these.</span>
        : weak.map(([t, k]) => <div class="row" style="padding:4px 0"><span>{TAG_TEXT[t]}</span>
          <span class="muted" style="text-align:right">{k.toFixed(1)} per game</span>
          <a href={`#/puzzles/theme:${PRACTISE[t]}`} style="flex:0 0 auto"><button style="padding:6px 10px;font-size:14px">Practise</button></a></div>)}
    </div>
    {backupDue && <a href="#/settings" style="color:inherit;text-decoration:none"><div class="card" style="border:1px solid var(--orange)">
      <b>Back up your games</b><div class="muted">iPhone can clear website data. Tap to save a backup file.</div></div></a>}
  </main>;
}

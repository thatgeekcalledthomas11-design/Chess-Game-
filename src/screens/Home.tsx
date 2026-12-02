// Launch pad: what's waiting, your top weaknesses, and a backup reminder.
import { useEffect, useState } from 'preact/hooks';
import { games, kv, type Game } from '../lib/db';
import { TAG_TEXT, type Tag } from '../lib/review';
import { loadSettings } from '../lib/settings';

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
  useEffect(() => { (async () => {
    const all = await games.all(); setGs(all);
    setActive(!!(await kv.get('active', null)));
    const s = await loadSettings();
    setBackupDue(all.length > 0 && Date.now() - s.lastBackup > 7 * 864e5);
  })(); }, []);
  const unreviewed = gs.filter(g => !g.review);
  const weak = weaknesses(gs);

  return <main>
    <h1>Chess Gym</h1>
    <div class="grid2">
      <a href="#/play"><button class="primary big" style="width:100%">{active ? 'Continue game' : 'Play'}</button></a>
      <a href="#/games"><button class="big" style="width:100%">Games</button></a>
    </div>
    {unreviewed.length > 0 && <a href={`#/review/${unreviewed[0].id}`} style="color:inherit;text-decoration:none">
      <div class="card"><b>{unreviewed.length} game{unreviewed.length > 1 ? 's' : ''} waiting for review</b>
        <div class="muted">Tap to review the latest one.</div></div></a>}
    <h2>Your top weaknesses</h2>
    <div class="card">
      {weak.length === 0 ? <span class="muted">Review a few games to see these.</span>
        : weak.map(([t, k]) => <div class="row" style="padding:4px 0"><span>{TAG_TEXT[t]}</span>
          <span class="muted" style="text-align:right">{k.toFixed(1)} per game</span></div>)}
    </div>
    {backupDue && <a href="#/settings" style="color:inherit;text-decoration:none"><div class="card" style="border:1px solid var(--orange)">
      <b>Back up your games</b><div class="muted">iPhone can clear website data. Tap to save a backup file.</div></div></a>}
  </main>;
}

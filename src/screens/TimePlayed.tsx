// Hours spent in the app each day, split by activity.
import { useEffect, useState } from 'preact/hooks';
import { timeLog, type DayTime } from '../lib/db';
import { today } from '../lib/timer';

const ACTS = [['play', 'Playing'], ['puzzles', 'Puzzles'], ['openings', 'Openings'], ['review', 'Reviewing'], ['other', 'Other']] as const;
const total = (d?: DayTime) => Object.values(d ?? {}).reduce((a, b) => a + (b ?? 0), 0);
const hm = (s: number) => { const m = Math.round(s / 60); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`; };
const daysBack = (n: number) => [...Array(n).keys()].reverse().map(i => today(new Date(Date.now() - i * 864e5)));

export function TimePlayed() {
  const [log, setLog] = useState<Record<string, DayTime>>({});
  const [range, setRange] = useState(7);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => { timeLog.all().then(setLog); }, []);

  const days = daysBack(range);
  const max = Math.max(600, ...days.map(d => total(log[d])));
  const sum = (ds: string[]) => ds.reduce((a, d) => a + total(log[d]), 0);
  let streak = 0;
  for (const d of daysBack(400).reverse()) { if (total(log[d]) > 0) streak++; else if (d !== today()) break; }
  const sel = pick ?? today();

  return <main>
    <h1>Time played</h1>
    <div class="grid2">
      <div class="card"><div class="muted">Last 7 days</div><b>{hm(sum(daysBack(7)))}</b></div>
      <div class="card"><div class="muted">Last 30 days</div><b>{hm(sum(daysBack(30)))}</b></div>
      <div class="card"><div class="muted">All time</div><b>{hm(Object.values(log).reduce((a, d) => a + total(d), 0))}</b></div>
      <div class="card"><div class="muted">Day streak</div><b>{streak}</b></div>
    </div>
    <div class="row" style="margin:6px 0">{[7, 30].map(n =>
      <button class={range === n ? 'primary' : ''} onClick={() => setRange(n)}>{n} days</button>)}</div>
    <div class="card">
      <div class="chart">{days.map(d => <div onClick={() => setPick(d)} title={d}>
        {ACTS.map(([k]) => <div class={`seg-${k}`} style={{ height: `${(100 * (log[d]?.[k] ?? 0)) / max}%`, opacity: d === sel ? 1 : 0.75 }} />)}
      </div>)}</div>
      <div class="row muted" style="font-size:12px;margin-top:4px"><span>{days[0].slice(5)}</span><span style="text-align:right">today</span></div>
    </div>
    <div class="card">
      <b>{sel === today() ? 'Today' : new Date(sel).toLocaleDateString()}: {hm(total(log[sel]))}</b>
      {ACTS.map(([k, name]) => <div class="row" style="padding:3px 0">
        <span><span class={`seg-${k}`} style="display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px" />{name}</span>
        <span style="text-align:right">{hm(log[sel]?.[k] ?? 0)}</span></div>)}
    </div>
    <p class="muted">Only active time counts: the timer pauses when the app is closed or after 2 minutes without a tap.</p>
  </main>;
}

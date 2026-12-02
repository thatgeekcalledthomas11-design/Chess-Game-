// Opening courses: watch a line, practise it, drill it on a spaced schedule, solve its puzzles, play it out.
import { useEffect, useState } from 'preact/hooks';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { Board } from '../ui/Board';
import { Solver } from '../ui/Solver';
import { COURSES, parseChapter, type Chapter, type Course } from '../content/openings';
import { isDue, loadSrs, recordLine, type Srs } from '../lib/book';
import { kv } from '../lib/db';

export function Learn({ course, chapter, mode }: { course?: string; chapter?: string; mode?: string }) {
  const c = COURSES.find(x => x.key === course);
  if (!c) return <CourseList />;
  if (mode === 'drill') return <Drill c={c} />;
  const ch = c.chapters.find(x => x.id === chapter);
  if (!ch) return <CoursePage c={c} />;
  return mode === 'practice' ? <Practice c={c} ch={ch} /> : <Watch c={c} ch={ch} />;
}

function useSrs() { const [s, setS] = useState<Record<string, Srs>>({}); useEffect(() => { loadSrs().then(setS); }, []); return s; }

function CourseList() {
  const srs = useSrs();
  return <main>
    <h1>Learn openings</h1>
    {COURSES.map(c => {
      const learned = c.chapters.filter(ch => srs[ch.id]).length, due = c.chapters.filter(ch => isDue(srs[ch.id])).length;
      return <a href={`#/learn/${c.key}`} style="color:inherit;text-decoration:none"><div class="card">
        <div class="row"><b>{c.name}</b><span class="muted" style="text-align:right">as {c.color === 'w' ? 'White' : 'Black'}</span></div>
        <div class="muted">{learned}/{c.chapters.length} lines learned{due ? ` · ${due} due for review` : ''}</div>
      </div></a>;
    })}
  </main>;
}

function status(s?: Srs) {
  if (!s) return 'New';
  if (isDue(s)) return 'Due now';
  const d = Math.ceil((s.due - Date.now()) / 864e5);
  return `Review in ${d} day${d === 1 ? '' : 's'}`;
}

async function playItOut(c: Course, ch: Chapter) {
  const steps = parseChapter(ch.pgn);
  await kv.set('startFrom', { fen: steps.at(-1)!.fenAfter, me: c.color, label: `${c.name}: ${ch.title}` });
  await kv.set('active', null);
  location.hash = '#/play';
}

function CoursePage({ c }: { c: Course }) {
  const srs = useSrs();
  const due = c.chapters.filter(ch => isDue(srs[ch.id])).length;
  return <main>
    <a href="#/learn" class="muted">‹ All openings</a>
    <h1>{c.name}</h1>
    <p class="muted" style="margin-top:0">{c.intro}</p>
    <div class="grid2">
      <a href={`#/learn/${c.key}/-/drill`}><button class="primary" style="width:100%" disabled={!due}>{due ? `Review ${due} due` : 'Nothing due'}</button></a>
      <a href={`#/puzzles/course:${c.key}`}><button style="width:100%">Opening puzzles</button></a>
    </div>
    {c.chapters.map(ch => <div class="card">
      <div class="row"><b>{ch.trap ? '⚠ ' : ''}{ch.title}</b><span class={`muted ${isDue(srs[ch.id]) ? 'lbl-mistake' : ''}`} style="text-align:right;flex:0 0 auto">{status(srs[ch.id])}</span></div>
      <p class="muted" style="margin:4px 0 8px">{ch.intro}</p>
      <div class="row">
        <a href={`#/learn/${c.key}/${ch.id}/watch`}><button style="width:100%">Watch</button></a>
        <a href={`#/learn/${c.key}/${ch.id}/practice`}><button style="width:100%">Practise</button></a>
        <button onClick={() => playItOut(c, ch)}>Play on</button>
      </div>
    </div>)}
  </main>;
}

function Watch({ c, ch }: { c: Course; ch: Chapter }) {
  const steps = parseChapter(ch.pgn);
  const [i, setI] = useState(0);
  const s = steps[i - 1];
  return <main>
    <a href={`#/learn/${c.key}`} class="muted">‹ {c.name}</a>
    <h1>{ch.title}</h1>
    <Board fen={s ? s.fenAfter : DEFAULT_POSITION} orientation={c.color === 'w' ? 'white' : 'black'} lastMove={s?.uci} />
    <div class="card" style="min-height:76px">
      {s ? <><b>{Math.ceil(i / 2)}{i % 2 ? '.' : '...'} {s.san}</b><p style="margin:4px 0 0">{s.note ?? ''}</p></> : <p style="margin:0">{ch.intro}</p>}
    </div>
    <div class="row">
      <button onClick={() => setI(Math.max(0, i - 1))} disabled={!i}>◀ Back</button>
      {i < steps.length ? <button class="primary" onClick={() => setI(i + 1)}>Next ▶</button>
        : <a href={`#/learn/${c.key}/${ch.id}/practice`}><button class="primary" style="width:100%">Now practise it</button></a>}
    </div>
  </main>;
}

function LineTrainer({ c, ch, drill, onDone }: { c: Course; ch: Chapter; drill: boolean; onDone: (ok: boolean) => void }) {
  const steps = parseChapter(ch.pgn);
  const [ply, setPly] = useState(0);
  const note = drill ? undefined : steps[ply - 1]?.note;
  const last = steps[ply - 1];
  const mine = last && new Chess(ply > 1 ? steps[ply - 2].fenAfter : DEFAULT_POSITION).turn() === c.color;
  return <>
    <Solver fen={DEFAULT_POSITION} line={steps.map(s => s.uci)} me={c.color} onStep={setPly} onDone={onDone} />
    {!drill && note && <div class="card"><b>{mine ? 'Your move' : 'They play'} {last.san}</b><p style="margin:4px 0 0">{note}</p></div>}
  </>;
}

function Practice({ c, ch }: { c: Course; ch: Chapter }) {
  const [res, setRes] = useState<boolean | null>(null);
  const [n, setN] = useState(0);
  return <main>
    <a href={`#/learn/${c.key}`} class="muted">‹ {c.name}</a>
    <h1>Practise: {ch.title}</h1>
    <p class="muted" style="margin-top:0">Play your moves; theirs play automatically. A wrong move gets a hint first.</p>
    <LineTrainer key={n} c={c} ch={ch} drill={false} onDone={ok => { setRes(ok); recordLine(ch.id, ok, false); }} />
    {res !== null && <div class="card">
      <b class={res ? 'lbl-best' : 'lbl-mistake'}>{res ? 'Perfect! Line learned. It will come back for review tomorrow.' : 'Done, with some help. Try it again until it\'s clean.'}</b>
      <div class="row" style="margin-top:8px"><button onClick={() => { setRes(null); setN(n + 1); }}>Again</button>
        <a href={`#/learn/${c.key}`}><button style="width:100%">Back to course</button></a></div>
    </div>}
  </main>;
}

function Drill({ c }: { c: Course }) {
  const srs = useSrs();
  const [queue, setQueue] = useState<Chapter[] | null>(null);
  const [res, setRes] = useState<boolean | null>(null);
  useEffect(() => { if (Object.keys(srs).length && !queue) setQueue(c.chapters.filter(ch => isDue(srs[ch.id]))); }, [srs]);
  const ch = queue?.[0];
  return <main>
    <a href={`#/learn/${c.key}`} class="muted">‹ {c.name}</a>
    <h1>Review {c.name}</h1>
    {!ch ? <p class="muted">{queue ? 'All due lines reviewed. Nice work.' : 'Loading…'}</p> : <>
      <p class="muted" style="margin-top:0">{ch.title}. From memory: no notes this time. {queue!.length} left.</p>
      <LineTrainer key={ch.id} c={c} ch={ch} drill onDone={ok => { setRes(ok); recordLine(ch.id, ok, true); }} />
      {res !== null && <div class="card"><b class={res ? 'lbl-best' : 'lbl-mistake'}>{res ? 'Correct. Next review is further away.' : 'Missed a move. This line comes back tomorrow.'}</b>
        <button class="primary" style="width:100%;margin-top:8px" onClick={() => { setRes(null); setQueue(queue!.slice(1)); }}>Next</button></div>}
    </>}
  </main>;
}

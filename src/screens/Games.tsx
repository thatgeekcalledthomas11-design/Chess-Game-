// Your saved games, plus importing from Chess.com or pasted PGN.
import { useEffect, useState } from 'preact/hooks';
import { games, type Game } from '../lib/db';
import { fetchChessCom, parsePgn, splitPgns } from '../lib/importer';
import { loadSettings, saveSettings } from '../lib/settings';

const outcome = (g: Game) => g.result === '1/2-1/2' ? 'Draw' : g.result === '*' ? '—'
  : (g.result === '1-0') === (g.myColor === 'w') ? 'Won' : 'Lost';

export function Games() {
  const [list, setList] = useState<Game[]>([]);
  const [user, setUser] = useState('');
  const [pgn, setPgn] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => setList(await games.all());
  useEffect(() => { load(); loadSettings().then(s => setUser(s.chesscomUser)); }, []);

  async function save(found: Game[]) {
    const have = new Set(list.map(g => g.url ?? g.ucis.join('')));
    const fresh = found.filter(g => !have.has(g.url ?? g.ucis.join('')));
    for (const g of fresh) await games.put(g);
    setMsg(`Added ${fresh.length} new game${fresh.length === 1 ? '' : 's'}.`); load();
  }
  async function chesscom() {
    setBusy(true); setMsg('Fetching from Chess.com…');
    try {
      const s = await loadSettings(); await saveSettings({ ...s, chesscomUser: user.trim() });
      await save(await fetchChessCom(user.trim()));
    } catch (e) {
      setMsg(`Couldn't reach Chess.com (${(e as Error).message}). Instead: on chess.com open Archive, download your games as PGN, and paste them below.`);
    }
    setBusy(false);
  }
  async function paste() {
    const s = await loadSettings();
    const found: Game[] = [];
    for (const t of splitPgns(pgn)) { try { found.push(parsePgn(t, s.chesscomUser)); } catch { /* skip */ } }
    if (!found.length) return setMsg("Couldn't read that PGN. Paste the full game text, including the [Event ...] lines or just the moves.");
    await save(found); setPgn('');
  }

  return <main>
    <h1>Games</h1>
    <div class="card">
      <b>Import from Chess.com</b>
      <div class="row" style="margin-top:8px">
        <input placeholder="Chess.com username" value={user} onInput={e => setUser((e.target as HTMLInputElement).value)} autocapitalize="off" />
        <button style="flex:0 0 auto" disabled={!user.trim() || busy} onClick={chesscom}>Fetch</button>
      </div>
      <p class="muted" style="margin:6px 0 0">Gets your rapid games from the last 2 months.</p>
    </div>
    <details class="card"><summary><b>Paste a game (PGN)</b></summary>
      <textarea rows={5} value={pgn} onInput={e => setPgn((e.target as HTMLTextAreaElement).value)} placeholder="[Event ...] 1. e4 e5 2. Nf3 ..." />
      <button style="margin-top:8px;width:100%" disabled={!pgn.trim()} onClick={paste}>Add game</button>
    </details>
    {msg && <p class="muted">{msg}</p>}
    <div class="card" style="padding:0">
      {list.length === 0 && <p class="muted" style="padding:12px">No games yet. Play one or import some.</p>}
      {list.map(g => <a class="list-item" href={`#/review/${g.id}`}>
        <div><b>{g.myColor === 'w' ? g.black : g.white}</b>
          <div class="muted">{new Date(g.date).toLocaleDateString()} · {g.source === 'app' ? 'In app' : g.source === 'chesscom' ? 'Chess.com' : 'PGN'} · {Math.ceil(g.ucis.length / 2)} moves</div></div>
        <div style="text-align:right"><b>{outcome(g)}</b>
          <div class="muted">{g.review ? `${Math.round((g.myColor === 'w' ? g.review.accuracy.w : g.review.accuracy.b) ?? 0)}%` : 'Not reviewed'}</div></div>
      </a>)}
    </div>
  </main>;
}

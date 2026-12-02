// Engine choice, Chess.com username, and backup.
import { useEffect, useState } from 'preact/hooks';
import { exportAll, importAll } from '../lib/db';
import { fullEngineAvailable } from '../lib/engine';
import { loadSettings, saveSettings, type Settings } from '../lib/settings';

export function SettingsScreen() {
  const [s, setS] = useState<Settings | null>(null);
  const [full, setFull] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { loadSettings().then(setS); fullEngineAvailable().then(setFull); }, []);
  if (!s) return <main />;
  const update = (p: Partial<Settings>) => { const n = { ...s, ...p }; setS(n); saveSettings(n); };

  async function backup() {
    const blob = new Blob([await exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `chess-gym-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    update({ lastBackup: Date.now() }); setMsg('Backup saved. On iPhone it goes to the Files app (Downloads).');
  }
  async function restore(f?: File) {
    if (!f) return;
    try { setMsg(`Restored ${await importAll(await f.text())} games.`); } catch (e) { setMsg((e as Error).message); }
  }

  return <main>
    <h1>Settings</h1>
    <div class="card">
      <b>Engine</b>
      <label><input type="radio" style="width:auto" checked={s.engine === 'lite'} onChange={() => update({ engine: 'lite' })} /> Stockfish lite (fast, 2 MB, recommended on phone)</label>
      <label><input type="radio" style="width:auto" disabled={!full} checked={s.engine === 'full'} onChange={() => update({ engine: 'full' })} /> Full Stockfish (strongest, ~99 MB download, slower reviews)</label>
      {!full && <p class="muted">Full Stockfish isn't included in this copy of the app yet.</p>}
    </div>
    <div class="card">
      <b>Blunder-check prompt</b>
      <label><input type="checkbox" style="width:auto" checked={s.blunderCheck} onChange={e => update({ blunderCheck: (e.target as HTMLInputElement).checked })} /> Ask me to tick checks, captures and threats before each move in new games</label>
      <p class="muted">You can also skip it for one move, or turn it off for one game, from the prompt itself.</p>
    </div>
    <div class="card">
      <b>Chess.com username</b>
      <input style="margin-top:8px" value={s.chesscomUser} autocapitalize="off" onChange={e => update({ chesscomUser: (e.target as HTMLInputElement).value.trim() })} />
      <p class="muted">Used to import your games and to know which side you played.</p>
    </div>
    <div class="card">
      <b>Backup</b>
      <p class="muted">Saves all games, reviews and time played to one file.</p>
      <div class="row"><button onClick={backup}>Save backup</button>
        <label class="btn" style="margin:0;text-align:center;color:var(--text)">Restore<input type="file" accept=".json,application/json" style="display:none"
          onChange={e => restore((e.target as HTMLInputElement).files?.[0])} /></label></div>
      {msg && <p class="muted">{msg}</p>}
    </div>
  </main>;
}

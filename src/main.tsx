import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './style.css';
import { startTimer, setActivity } from './lib/timer';
import { Home } from './screens/Home';
import { Play } from './screens/Play';
import { Games } from './screens/Games';
import { Review } from './screens/Review';
import { TimePlayed } from './screens/TimePlayed';
import { SettingsScreen } from './screens/Settings';
import { Puzzles } from './screens/Puzzles';
import { Learn } from './screens/Learn';
import { JumpIn } from './screens/JumpIn';
import { Train } from './screens/Train';
import { Progress } from './screens/Progress';

const TABS = [['home', '⌂', 'Home'], ['play', '♞', 'Play'], ['puzzles', '✦', 'Puzzles'], ['learn', '❖', 'Learn'], ['games', '☰', 'Games']];
const route = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);

function App() {
  const [r, setR] = useState(route());
  useEffect(() => { const f = () => setR(route()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [page, arg, arg2, arg3] = r;
  const act = page === 'play' || page === 'jump' ? 'play' : page === 'review' ? 'review' : page === 'puzzles' ? 'puzzles' : page === 'learn' ? 'openings' : page === 'train' ? 'puzzles' : 'other';
  useEffect(() => { setActivity(act); }, [act]);
  const screen = page === 'play' ? <Play /> : page === 'games' ? <Games /> : page === 'review' ? <Review id={arg} />
    : page === 'time' ? <TimePlayed /> : page === 'settings' ? <SettingsScreen /> : page === 'puzzles' ? <Puzzles mode={arg} />
    : page === 'learn' ? <Learn course={arg} chapter={arg2} mode={arg3} /> : page === 'jump' ? <JumpIn /> : page === 'train' ? <Train tool={arg} /> : page === 'progress' ? <Progress /> : <Home />;
  const tab = page === 'review' ? 'games' : page === 'jump' ? 'play' : ['time', 'settings', 'train', 'progress'].includes(page) ? 'home' : page || 'home';
  return <>
    <div key={r.join('/')}>{screen}</div>
    <nav class="tabs">{TABS.map(([k, icon, name]) =>
      <a href={`#/${k}`} class={tab === k ? 'on' : ''}><span>{icon}</span>{name}</a>)}</nav>
  </>;
}

startTimer();
render(<App />, document.getElementById('app')!);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');

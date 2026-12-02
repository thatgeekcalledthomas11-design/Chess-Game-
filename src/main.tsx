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

const TABS = [['home', '⌂', 'Home'], ['play', '♞', 'Play'], ['games', '☰', 'Games'], ['time', '◷', 'Time'], ['settings', '⚙', 'Settings']];
const route = () => location.hash.replace(/^#\/?/, '').split('/');

function App() {
  const [r, setR] = useState(route());
  useEffect(() => { const f = () => setR(route()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const [page, arg] = r;
  useEffect(() => { setActivity(page === 'play' ? 'play' : page === 'review' ? 'review' : 'other'); }, [page]);
  const screen = page === 'play' ? <Play /> : page === 'games' ? <Games /> : page === 'review' ? <Review id={arg} />
    : page === 'time' ? <TimePlayed /> : page === 'settings' ? <SettingsScreen /> : <Home />;
  const tab = page === 'review' ? 'games' : page || 'home';
  return <>
    {screen}
    <nav class="tabs">{TABS.map(([k, icon, name]) =>
      <a href={`#/${k}`} class={tab === k ? 'on' : ''}><span>{icon}</span>{name}</a>)}</nav>
  </>;
}

startTimer();
render(<App />, document.getElementById('app')!);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');

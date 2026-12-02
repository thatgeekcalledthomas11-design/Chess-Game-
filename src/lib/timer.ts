// Counts active time only: pauses when the app is hidden or after 2 minutes without a tap.
import { timeLog, type Activity } from './db';

const TICK = 15, IDLE_MS = 120_000;
let current: Activity | null = null;
let lastInput = Date.now();

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function setActivity(a: Activity | null) { current = a; lastInput = Date.now(); }

export function startTimer() {
  const touch = () => { lastInput = Date.now(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, touch, { passive: true }));
  setInterval(() => {
    if (!current || document.hidden || Date.now() - lastInput > IDLE_MS) return;
    timeLog.add(today(), current, TICK);
  }, TICK * 1000);
}

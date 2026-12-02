// App settings, stored on the device.
import { kv } from './db';
import type { EngineKind } from './engine';
import type { BotLevel } from './bot';

export interface Settings {
  engine: EngineKind; chesscomUser: string;
  botLevel: BotLevel; color: 'w' | 'b' | 'random'; clock: string; practice: boolean;
  lastBackup: number; blunderCheck: boolean;
}
export const DEFAULTS: Settings = {
  engine: 'lite', chesscomUser: '', botLevel: 500, color: 'random', clock: '15+10', practice: true, lastBackup: 0, blunderCheck: true,
};
export const loadSettings = async (): Promise<Settings> => ({ ...DEFAULTS, ...(await kv.get<Partial<Settings>>('settings', {})) });
export const saveSettings = (s: Settings) => kv.set('settings', s);

/** Clock options: minutes + increment seconds; 'none' = no clock. */
export const CLOCKS = ['none', '10+0', '15+10', '30+0'];
export const parseClock = (c: string) => {
  if (c === 'none') return null;
  const [m, inc] = c.split('+').map(Number);
  return { ms: m * 60_000, inc: inc * 1000 };
};

// Chessground board (the same board Lichess uses), wrapped for Preact.
import { useEffect, useRef } from 'preact/hooks';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Key } from 'chessground/types';
import type { DrawShape } from 'chessground/draw';
import { Chess, SQUARES } from 'chess.js';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';

export type Brush = 'green' | 'red' | 'blue' | 'yellow' | 'paleBlue' | 'paleGreen' | 'paleRed' | 'paleGrey';
interface Props {
  fen: string; orientation: 'white' | 'black';
  canMove?: boolean; lastMove?: string; arrows?: { uci: string; brush: Brush }[];
  onMove?: (uci: string) => void;
  onSelect?: (square: string) => void; coords?: boolean;
}

function dests(fen: string): Map<Key, Key[]> {
  const c = new Chess(fen), m = new Map<Key, Key[]>();
  for (const s of SQUARES) {
    const ms = c.moves({ square: s, verbose: true });
    if (ms.length) m.set(s, ms.map(x => x.to));
  }
  return m;
}

export function Board({ fen, orientation, canMove, lastMove, arrows = [], onMove, onSelect, coords = true }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const api = useRef<Api | undefined>(undefined);
  const cb = useRef(onMove);
  cb.current = onMove;
  const sel = useRef(onSelect);
  sel.current = onSelect;

  useEffect(() => {
    api.current = Chessground(el.current!, {
      animation: { duration: 180 }, coordinates: coords, events: { select: k => sel.current?.(k) },
      movable: { free: false, showDests: true, events: { after: (o, d) => cb.current?.(o + d) } },
      premovable: { enabled: false }, drawable: { enabled: true },
    });
    return () => api.current?.destroy();
  }, []);

  useEffect(() => {
    const c = new Chess(fen);
    const turn = c.turn() === 'w' ? 'white' : 'black';
    api.current?.set({
      fen, orientation, turnColor: turn, check: c.inCheck() ? turn : false,
      lastMove: lastMove ? [lastMove.slice(0, 2) as Key, lastMove.slice(2, 4) as Key] : undefined,
      movable: { color: canMove ? turn : undefined, dests: canMove ? dests(fen) : new Map() },
    });
    // a 2-letter square draws a circle, a 4-letter move draws an arrow
    const shapes: DrawShape[] = arrows.map(a => ({ orig: a.uci.slice(0, 2) as Key, dest: (a.uci.slice(2, 4) || undefined) as Key | undefined, brush: a.brush }));
    api.current?.setAutoShapes(shapes);
  }, [fen, orientation, canMove, lastMove, JSON.stringify(arrows)]);

  return <div class="board-wrap"><div ref={el} class="cg-wrap" /></div>;
}

# Chess Gym

A private chess trainer for iPhone: a web app added to the home screen. Design: see the "Chess Practice App: Design Document".

## Project summary (keep this short; start each build chat with it)
- Stack: Vite + Preact + TypeScript, chess.js (rules), chessground (board), stockfish.js 19 in a Web Worker, IndexedDB via idb.
- Engines: lite single-threaded (default, ~2 MB) and full single-threaded (~99 MB, copied only when FULL_ENGINE=1; the deploy workflow does this).
- Data stays on the device (`src/lib/db.ts`); backup/restore in Settings.
- Done: Phase 1 = play bot 400-1500 or full Stockfish, clocks, saved/resumable games, Chess.com + PGN import, two-pass review with Lichess formulas, why-tags (allowed mate, missed threat, hung piece, missed win), Time played page, home screen, offline PWA.
- Next: Phase 2/3 = puzzles (Lichess CC0 database), Jump-in mode, more tags; then openings.

## Layout
- `src/lib/` logic: `engine.ts` worker wrapper, `uci.ts` parsing, `evals.ts` formulas, `review.ts` + `chessutil.ts` review and why-tags, `bot.ts`, `db.ts`, `importer.ts`, `timer.ts`, `settings.ts`.
- `src/screens/` one file per screen; `src/ui/Board.tsx` board wrapper.
- `tests/review.test.ts` runs the real engine on games with known mistakes (`npm test`).

## Commands
`npm run dev` · `npm run build` · `npm test`

# Chess Gym

A private chess trainer for iPhone: a web app added to the home screen. Design: see the "Chess Practice App: Design Document".

## Project summary (keep this short; start each build chat with it)
- Stack: Vite + Preact + TypeScript, chess.js (rules), chessground (board), stockfish.js 19 in a Web Worker, IndexedDB via idb.
- Engines: lite single-threaded (default, ~2 MB) and full single-threaded (~99 MB, copied only when FULL_ENGINE=1; the deploy workflow does this).
- Data stays on the device (`src/lib/db.ts`); backup/restore in Settings.
- Done: Phase 1 = play bot 400-1500 or full Stockfish, clocks, saved/resumable games, Chess.com + PGN import, two-pass review with Lichess formulas, why-tags (allowed mate, missed threat, hung piece, missed win), Time played page, home screen, offline PWA.
- Done: Phase 2 = puzzles (Lichess CC0 database, built in the deploy workflow by `scripts/build-puzzles.js`: 4,000 per 100-point band 400-1800 + 600 per opening course), puzzle rating, mistake puzzles (spaced), speed run, Jump-in, opening courses (`src/content/openings.ts`) with watch/practise/spaced drill/play on, "left your repertoire" note in reviews.
- Done: Phase 3 = blunder-check prompt, endgame + convert drills (`src/content/drills.ts`), threat spotter, board vision, Progress page.
- Done: Phase 4 = review v2 (REVIEW_VERSION in `review.ts`; old reviews redo automatically): fork/pin/skewer detection (`tacticOf` in `chessutil.ts`), "missed their blunder" tag, trades no longer counted as hung pieces, per-phase accuracy; review screen with compare arrows (red played / green best), their-reply arrow, step-through best line, live engine panel (`ui/EnginePanel.tsx`) with top-3 arrows, guess-first, try-it-yourself; blunder-check skip/turn-off + Settings switch; promotion picker.
- Ideas next: Maia human-like bot, notes on positions, a review of all games at once (weekly report).

## Layout
- `src/lib/` logic: `engine.ts` worker wrapper, `uci.ts` parsing, `evals.ts` formulas, `review.ts` + `chessutil.ts` review and why-tags, `bot.ts`, `db.ts`, `importer.ts`, `timer.ts`, `settings.ts`.
- `src/screens/` one file per screen; `src/ui/Board.tsx` board wrapper.
- Tests (`npm test`, real engine): `review.test.ts` (why-tags), `openings.test.ts` (course lines legal and sound), `drills.test.ts` (drills winning).
- Local puzzles: `node scripts/build-puzzles.js scripts/sample-puzzles.csv`.

## Commands
`npm run dev` · `npm run build` · `npm test`

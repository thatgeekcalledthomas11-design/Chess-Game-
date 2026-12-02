// Opening courses, from the Opening Repertoire Guide. Each chapter is a line of moves;
// {notes} explain the move just before them. Adding a chapter = adding an entry here.
import { Chess, type Color } from 'chess.js';
import type { CourseKey } from '../lib/puzzles';

export interface Chapter { id: string; title: string; trap?: boolean; intro: string; pgn: string }
export interface Course { key: CourseKey; name: string; color: Color; intro: string; chapters: Chapter[] }

export const COURSES: Course[] = [{
  key: 'london', name: 'London System', color: 'w',
  intro: 'The same setup against almost anything: d4, Bf4, e3, Nf3, c3, Bd3, Nbd2, castle. Bishop to f4 before e3.',
  chapters: [
    { id: 'l-main', title: 'The setup', intro: 'Black plays the most common moves. Learn the setup and why each move is played.',
      pgn: 'd4 {Grab the centre.} d5 Bf4 {The bishop comes out BEFORE e3, so it is not locked in.} Nf6 e3 {Supports d4 and opens a path for the other bishop.} e6 Nf3 {Develop the knight; it guards d4 and can jump to e5 later.} c5 c3 {The pawn triangle c3-d4-e3 makes your centre rock solid.} Nc6 Nbd2 {This knight goes to d2, not c3, so c3 stays a pawn.} Bd6 Bg3 {Keep your good bishop. If ...Bxg3, recapture hxg3 and your rook gets the h-file.} O-O Bd3 {Both bishops now aim at the black king.} b6 O-O {Castle. The setup is complete: now look for Ne5 and Qc2/Qe2 ideas.}' },
    { id: 'l-qb6', title: 'Black hits b2 with ...Qb6', intro: 'When your bishop leaves c1, b2 can be loose. Here is the calm answer.',
      pgn: 'd4 d5 Bf4 c5 e3 Nc6 c3 Qb6 {The queen attacks b2.} Qb3 {Offer a queen trade. Qc1 (just guarding b2) is also fine.} Qxb3 axb3 {Take back towards the centre. Your rook now uses the open a-file.}' },
    { id: 'l-kid', title: 'King\'s Indian setup (...g6)', intro: 'Black fianchettoes. Keep the same setup and give your bishop a retreat square.',
      pgn: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 {Against ...g6 the bishop is safer on e2.} d6 h3 {Gives the f4 bishop the h2 square if Black chases it with ...Nh5 or ...e5.} Nbd7 O-O {Castle; then c3 or c4 next.}' },
    { id: 'l-nh5', title: 'Black chases the bishop with ...Nh5', intro: 'Don\'t let the knight swap off your bishop and wreck your pawns.',
      pgn: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Nh5 {The knight attacks your bishop.} Bg5 {Step aside with a threat: the bishop attacks Black\'s queen.} Be7 Bxe7 Qxe7 {A fair trade, and the h5 knight is now offside.}' },
    { id: 'l-dutch', title: 'The Dutch (...f5)', intro: 'Same setup. Black\'s king is a little weaker, so aim at it.',
      pgn: 'd4 f5 Nf3 {Develop and control e5.} Nf6 Bf4 e6 e3 Be7 Bd3 {The bishop eyes f5 and the king beyond.} O-O Nbd2 {Then castle and push for e4 or Ne5.}' },
    { id: 'l-englund', title: 'Trap: the Englund Gambit (...e5)', trap: true, intro: 'A trap opening. Take the pawn, then never play Bc3 when the queen grabs b2.',
      pgn: 'd4 e5 {A gambit: Black gives a pawn for tricks.} dxe5 {Take it.} Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 {Now the trap: 6.Bc3?? Bb4! and ...Qc1 is mate.} Nc3 {Defend with the knight instead. Black\'s queen is now in danger.}' },
  ],
}, {
  key: 'carokann', name: 'Caro-Kann', color: 'b',
  intro: 'Answer 1.e4 with ...c6 and ...d5. Golden rule: get the light bishop out (to f5 or g4) BEFORE ...e6.',
  chapters: [
    { id: 'c-adv', title: 'Advance Variation (3.e5)', intro: 'White grabs space. Bishop out first, then hit the centre with ...c5.',
      pgn: 'e4 c6 {Prepares ...d5 with a pawn backing it up.} d4 d5 {Challenge the centre.} e5 Bf5 {Bishop out BEFORE ...e6.} Nf3 e6 {Now ...e6 is safe: the bishop is already outside.} Be2 c5 {Strike at White\'s centre.} O-O Nc6 {Pile pressure on d4.} c3 Qb6 {Queen joins the attack on d4 and eyes b2.}' },
    { id: 'c-exch', title: 'Exchange Variation (3.exd5)', intro: 'A calm, symmetrical position. Develop naturally and watch b7.',
      pgn: 'e4 c6 d4 d5 exd5 cxd5 {Recapture with the c-pawn.} Bd3 Nc6 {Pressure on d4.} c3 Nf6 Bf4 Bg4 {The bishop gets out before ...e6, as always.} Qb3 {White attacks b7.} Qd7 {Simple: the queen guards b7.} Nd2 e6 {Now finish developing: ...Bd6 and castle.}' },
    { id: 'c-class', title: 'Classical (3.Nc3 dxe4)', intro: 'Trade in the centre, then develop the bishop with tempo.',
      pgn: 'e4 c6 d4 d5 Nc3 dxe4 {Trade the centre pawn.} Nxe4 Bf5 {Bishop out, hitting the knight.} Ng3 Bg6 {Step back; the bishop stays active on g6.} Nf3 Nd7 {Prepares ...Ngf6 safely.} Bd3 Bxd3 {Trade the bishops.} Qxd3 e6 {Now ...e6, then ...Ngf6, ...Be7 and castle.} O-O Ngf6' },
    { id: 'c-2n', title: 'Two Knights (2.Nc3 and 3.Nf3)', intro: 'Pin the knight, take it, and build the usual setup.',
      pgn: 'e4 c6 Nc3 d5 Nf3 Bg4 {Pin the knight to the queen.} h3 Bxf3 {Take it; White\'s queen comes out early.} Qxf3 e6 {Solid. Next ...Nf6, ...Nbd7, ...Be7 and castle.} d3 Nf6 Be2 Nbd7 O-O Be7' },
    { id: 'c-bc4', title: 'Early bishop (2.Bc4)', intro: 'Common at your level. Gain time by hitting the bishop.',
      pgn: 'e4 c6 Bc4 d5 {Attack the bishop and take the centre.} exd5 cxd5 Bb5+ Bd7 {Block the check with a piece.} Bxd7+ Qxd7 {You have the centre and easy development.}' },
    { id: 'c-trap', title: 'Trap to avoid: the Nd6 smothered mate', trap: true, intro: 'With White\'s queen on e2, ...Ngf6?? allows Nd6 checkmate. Play ...Ndf6 instead.',
      pgn: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 {Danger! Now ...Ngf6?? Nd6 is mate, because your e7 pawn blocks the king.} Ndf6 {The other knight goes to f6. Safe.}' },
  ],
}, {
  key: 'slav', name: 'Slav setup', color: 'b',
  intro: 'Against anything except 1.e4: ...d5, ...c6, ...Nf6, ...Bf5, ...e6, ...Nbd7, castle. Same plan as the Caro-Kann.',
  chapters: [
    { id: 's-qg', title: 'Queen\'s Gambit (2.c4)', intro: 'Answer c4 with ...c6: d5 stays defended and you keep the centre.',
      pgn: 'd4 d5 c4 c6 {Defend d5 with a pawn.} Nf3 Nf6 e3 Bf5 {Bishop out before ...e6.} Nc3 e6 Nh4 {White chases the bishop.} Bg6 {Step back. Your bishop is still great on g6.}' },
    { id: 's-nc3', title: 'Queen\'s Gambit with an early Nc3', intro: 'Here ...Bf5 runs into tricks, so play ...e6 first and develop.',
      pgn: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 {Solid: the bishop comes out later.} e3 Nbd7 Bd3 Bd6 O-O O-O {Castle. Later free the bishop with ...dxc4 and ...b5, or ...e5.}' },
    { id: 's-exch', title: 'Exchange Slav (3.cxd5)', intro: 'Symmetrical and calm. Copy the setup.',
      pgn: 'd4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Nf3 Nc6 Bf4 Bf5 {Bishop out before ...e6.} e3 e6 {Next ...Bd6 or ...Be7 and castle.}' },
    { id: 's-london', title: 'Against the London', intro: 'Copy the setup. If White\'s queen hits b7, answer with ...Qb6.',
      pgn: 'd4 d5 Bf4 Nf6 e3 c6 Nf3 Bf5 c4 e6 Qb3 {White attacks b7, which your bishop left behind.} Qb6 {Offer the queen trade; b7 is defended.}' },
    { id: 's-nf3', title: 'Against 1.Nf3', intro: 'The same shape. The bishop can go to g4 too.',
      pgn: 'Nf3 d5 g3 c6 Bg2 Bg4 {Bishop out first.} O-O Nd7 d3 Ngf6 {Next ...e6, ...Be7 and castle.}' },
    { id: 's-english', title: 'Against 1.c4 (English)', intro: '...c6 then ...d5. If White plays e4, it becomes Caro-Kann-like.',
      pgn: 'c4 c6 Nf3 d5 e3 Nf6 Nc3 e6 d4 Nbd7 {It has turned into a Slav: same plans.}' },
    { id: 's-e3', title: 'Against slow moves (1.e3 and others)', intro: 'Take the centre and develop: the setup works against anything.',
      pgn: 'e3 d5 d4 Nf6 Nf3 Bf5 {Bishop out first.} c4 c6 {Back to the Slav structure.}' },
  ],
}];

export interface Step { san: string; uci: string; note?: string; fenAfter: string }

/** Parses a chapter's moves and notes into steps (fen after each move). */
export function parseChapter(pgn: string): Step[] {
  const c = new Chess();
  const steps: Step[] = [];
  for (const tok of pgn.match(/\{[^}]*\}|\S+/g) ?? []) {
    if (tok.startsWith('{')) { steps[steps.length - 1].note = tok.slice(1, -1).trim(); continue; }
    const m = c.move(tok);
    steps.push({ san: m.san, uci: m.from + m.to + (m.promotion ?? ''), fenAfter: c.fen() });
  }
  return steps;
}

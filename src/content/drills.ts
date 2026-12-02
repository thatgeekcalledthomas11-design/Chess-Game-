// Endgame and convert-the-win drills: start positions played out against the bot. Win 3 times to pass.
import type { Color } from 'chess.js';
import type { BotLevel } from '../lib/bot';

export interface Drill { id: string; title: string; goal: string; fen: string; level: BotLevel; group: 'endgame' | 'convert'; me?: Color } // me defaults to White

export const DRILLS: Drill[] = [
  { id: 'e-queen', group: 'endgame', title: 'Queen checkmate', level: 'max', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
    goal: 'Push the king to the edge with your queen a knight\'s move away, bring your king up, then mate. Never stalemate!' },
  { id: 'e-2rooks', group: 'endgame', title: 'Two-rook checkmate', level: 'max', fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1',
    goal: 'The "ladder": the rooks take turns checking and cutting off a rank until the king is on the edge.' },
  { id: 'e-rook', group: 'endgame', title: 'Rook checkmate', level: 'max', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
    goal: 'Cut the king off with the rook, use your king to take away squares, and squeeze it to the edge.' },
  { id: 'e-opp', group: 'endgame', title: 'King in front of the pawn', level: 'max', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    goal: 'Your king is on the 6th rank in front of the pawn: that always wins. Use the opposition to escort the pawn home.' },
  { id: 'e-square', group: 'endgame', title: 'Rule of the square', level: 'max', fen: '8/8/8/8/k7/8/7P/7K w - - 0 1',
    goal: 'Their king is outside the pawn\'s "square", so it can\'t catch the pawn. Push it and promote.' },
  { id: 'c-knight', group: 'convert', title: 'A knight up (White)', level: 1200, fen: 'r1bqk2r/pppp1ppp/5n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 5',
    goal: 'You are a knight up. Castle, keep every piece defended, trade pieces when you can, then go for mate.' },
  { id: 'c-bishop', group: 'convert', title: 'A bishop up (Black)', level: 1200, fen: 'rnbqk2r/pp2ppbp/3p1np1/8/3NP3/2N5/PPP2PPP/R1BQK2R w KQkq - 0 6', me: 'b',
    goal: 'You are Black and a bishop up. Finish developing, castle, and trade down. Simple moves win.' },
  { id: 'c-rook', group: 'convert', title: 'A rook up (White)', level: 1200, fen: '2bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w Kk - 4 4',
    goal: 'You have an extra rook. Castle, open a file for your rooks, and avoid tricks.' },
];

import { Chess, parsePgn, type Color, type Move } from "@/lib/chess";

export interface ReplayPosition {
  fen: string;
  last: { from: number; to: number } | null;
  turn: Color;
  inCheck: boolean;
}

/** Replay a parsed move list up to `ply` half-moves and return the resulting position. */
export function replayPosition(moves: Move[], ply: number): ReplayPosition {
  const board = new Chess();
  let last: { from: number; to: number } | null = null;
  for (let index = 0; index < Math.max(0, Math.min(ply, moves.length)); index += 1) {
    const applied = board.quickMove(moves[index]);
    if (applied) last = { from: applied.from, to: applied.to };
  }
  return {
    fen: board.fen(),
    last,
    turn: board.turn,
    inCheck: board.isCheck(),
  };
}

export function parseGame(pgn: string) {
  return parsePgn(pgn);
}

export function positionAtPly(pgn: string, ply: number): string {
  const { moves } = parsePgn(pgn);
  return replayPosition(moves, ply).fen;
}

import { Chess, type Color, type Move, type PieceType, opposite } from "./chess";

const VALUES: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Tables are written from White's perspective with rank 8 first.
const PAWN = [
  0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10,
  25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10,
  10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT = [
  -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0,
  -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5,
  -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK = [
  0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0,
  0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0,
  5, 5, 0, 0, 0,
];

const QUEEN = [
  -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5,
  0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0,
  -10, -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MID = [
  -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40,
  -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30,
  -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0,
  10, 30, 20,
];

const KING_END = [
  -50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30,
  20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10,
  20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50,
];

const TABLES: Record<PieceType, number[]> = {
  p: PAWN,
  n: KNIGHT,
  b: BISHOP,
  r: ROOK,
  q: QUEEN,
  k: KING_MID,
};

function tableValue(type: PieceType, color: Color, square: number, endgame: boolean): number {
  const table = type === "k" && endgame ? KING_END : TABLES[type];
  const index = color === "w" ? square : square ^ 56;
  return table[index] ?? 0;
}

/** Static evaluation in centipawns, from White's perspective. */
export function evaluate(chess: Chess): number {
  let score = 0;
  let material = 0;
  let bishops = { w: 0, b: 0 };
  for (const piece of chess.board) {
    if (piece?.type !== "k") material += VALUES[piece?.type ?? "p"] ?? 0;
  }
  const endgame = material < 2400;

  for (let square = 0; square < 64; square += 1) {
    const piece = chess.board[square];
    if (!piece) continue;
    const sign = piece.color === "w" ? 1 : -1;
    score += sign * (VALUES[piece.type] + tableValue(piece.type, piece.color, square, endgame));
    if (piece.type === "b") bishops[piece.color] += 1;
  }

  if (bishops.w >= 2) score += 30;
  if (bishops.b >= 2) score -= 30;

  // Prefer having the side to move, very slightly.
  score += chess.turn === "w" ? 8 : -8;
  return score;
}

function moveScore(move: Move): number {
  let score = 0;
  if (move.captured) score += 1000 + (VALUES[move.captured.type] ?? 0) - (VALUES[move.piece.type] ?? 0) / 10;
  if (move.promotion) score += 900;
  if (move.flags.castle) score += 30;
  return score;
}

function orderedMoves(chess: Chess): Move[] {
  return chess.legalMoves().sort((a, b) => moveScore(b) - moveScore(a));
}

function quiesce(chess: Chess, alpha: number, beta: number, depth: number): number {
  const side = chess.turn;
  const staticEval = evaluate(chess) * (side === "w" ? 1 : -1);
  if (depth <= 0) return staticEval;
  let best = staticEval;
  if (best >= beta) return best;
  if (best > alpha) alpha = best;

  const captures = orderedMoves(chess).filter(
    (move) => move.flags.capture || move.promotion || move.flags.castle,
  );
  for (const move of captures) {
    const copy = chess.clone();
    copy.quickMove(move);
    const score = -quiesce(copy, -beta, -alpha, depth - 1);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function negamax(chess: Chess, depth: number, alpha: number, beta: number): number {
  const status = chess.status();
  if (status === "checkmate") return -100000 - depth * 100;
  if (["stalemate", "insufficient", "fifty-move"].includes(status)) return 0;
  if (depth <= 0) return quiesce(chess, alpha, beta, 2);

  let best = -Infinity;
  const moves = orderedMoves(chess);
  for (const move of moves) {
    const copy = chess.clone();
    copy.quickMove(move);
    const score = -negamax(copy, depth - 1, -beta, -alpha);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

export interface SearchResult {
  move: Move | null;
  score: number;
  line?: string[];
}

export function findBestMove(fen: string, depth = 2): SearchResult {
  const chess = new Chess(fen);
  const moves = orderedMoves(chess);
  if (!moves.length) return { move: null, score: 0 };

  let bestMove = moves[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  for (const move of moves) {
    const copy = chess.clone();
    copy.quickMove(move);
    const score = -negamax(copy, depth - 1, -Infinity, -alpha);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    if (score > alpha) alpha = score;
  }
  return { move: bestMove, score: bestScore };
}

export type BotId = "intern" | "regular" | "shark" | "ghost";

export interface BotProfile {
  id: BotId;
  name: string;
  rating: number;
  tagline: string;
  description: string;
  color: string;
}

export const BOTS: BotProfile[] = [
  {
    id: "intern",
    name: "The Intern",
    rating: 450,
    tagline: "Has read the rules. Mostly.",
    description: "Moves fast, thinks later. Perfect for your first uninterrupted game.",
    color: "#C9B98F",
  },
  {
    id: "regular",
    name: "The Regular",
    rating: 850,
    tagline: "Plays every Tuesday. Takes it personally.",
    description: "Punishes loose pieces and obvious blunders. A fair fight.",
    color: "#9DBB8A",
  },
  {
    id: "shark",
    name: "The Shark",
    rating: 1250,
    tagline: "Smells blood in the water.",
    description: "Calculates. Sets little traps. Will absolutely take your queen.",
    color: "#7BA6A0",
  },
  {
    id: "ghost",
    name: "The Ghost",
    rating: 1600,
    tagline: "Was here before you. Will be here after.",
    description: "Quiet, precise, punishing. For when you want the truth.",
    color: "#B4A7C7",
  },
];

export function chooseBotMove(fen: string, bot: BotId): Move | null {
  const chess = new Chess(fen);
  const moves = chess.legalMoves();
  if (!moves.length) return null;

  if (bot === "intern") {
    if (Math.random() < 0.45) return moves[Math.floor(Math.random() * moves.length)];
    const captures = moves.filter((move) => move.captured);
    if (captures.length) {
      captures.sort((a, b) => (VALUES[b.captured?.type ?? "p"] ?? 0) - (VALUES[a.captured?.type ?? "p"] ?? 0));
      return captures[0];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (bot === "regular") {
    if (Math.random() < 0.18) return moves[Math.floor(Math.random() * moves.length)];
    const best = findBestMove(fen, 1);
    return best.move ?? moves[0];
  }

  if (bot === "shark") {
    const best = findBestMove(fen, 2);
    return best.move ?? moves[0];
  }

  const best = findBestMove(fen, 3);
  return best.move ?? moves[0];
}

export interface MoveVerdict {
  loss: number;
  message: string;
  hangsMate?: boolean;
  isBlunder: boolean;
  isMistake: boolean;
  isGood: boolean;
}

/** Explain a just-played user move by looking at the opponent's strongest reply. */
export function judgeMove(beforeFen: string, afterFen: string, notation: string): MoveVerdict {
  const before = new Chess(beforeFen);
  const after = new Chess(afterFen);
  const side = before.turn;

  const reference = findBestMove(before.fen(), 2);
  const opponentBest = findBestMove(after.fen(), 2);
  if (!opponentBest.move) {
    return {
      loss: 0,
      message: "The game is over. That's the whole point.",
      isBlunder: false,
      isMistake: false,
      isGood: true,
    };
  }

  const reply = after.clone();
  reply.quickMove(opponentBest.move);
  if (reply.status() === "checkmate") {
    return {
      loss: 1000,
      hangsMate: true,
      message: `Careful — ${notation} walks into checkmate. The king is not a metaphor.`,
      isBlunder: true,
      isMistake: false,
      isGood: false,
    };
  }

  const userScoreAfter = -opponentBest.score;
  const loss = Math.max(0, reference.score - userScoreAfter);
  void side;

  if (loss > 300) {
    return {
      loss,
      message: "That drops serious material. Ask what your opponent wants before you move.",
      isBlunder: true,
      isMistake: false,
      isGood: false,
    };
  }
  if (loss > 120) {
    return {
      loss,
      message: "Not fatal, but you've handed over the initiative. Look for a more forcing idea.",
      isBlunder: false,
      isMistake: true,
      isGood: false,
    };
  }
  return {
    loss,
    message: "Solid — you kept the position together.",
    isBlunder: false,
    isMistake: false,
    isGood: true,
  };
}

/** A tiny helper used by UI code that wants a rough material balance. */
export function materialBalance(fen: string): number {
  const chess = new Chess(fen);
  let balance = 0;
  for (const piece of chess.board) {
    if (!piece || piece.type === "k") continue;
    balance += (piece.color === "w" ? 1 : -1) * VALUES[piece.type];
  }
  return balance;
}

export function evalToPercent(centipawns: number): number {
  return 50 + 50 * (2 / (1 + Math.exp(-centipawns / 320)) - 1);
}

export { opposite };

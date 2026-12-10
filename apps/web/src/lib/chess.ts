/**
 * A small, complete chess implementation.
 * Square indices are 0..63, starting at a8 and ending at h1 (FEN order).
 */

export type Color = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

export interface Piece {
  type: PieceType;
  color: Color;
}

export interface Move {
  from: number;
  to: number;
  piece: Piece;
  captured?: Piece;
  promotion?: PieceType;
  san?: string;
  flags: {
    capture: boolean;
    enPassant: boolean;
    castle?: "king" | "queen";
    doublePush: boolean;
  };
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface MoveInput {
  from: number | string;
  to: number | string;
  promotion?: PieceType;
}

export type GameStatus =
  | "playing"
  | "check"
  | "checkmate"
  | "stalemate"
  | "fifty-move"
  | "insufficient";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const FILES = "abcdefgh";
export const PROMOTION_PIECES: PieceType[] = ["q", "r", "b", "n"];

export const PIECE_VALUE: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

export function fileOf(square: number): number {
  return square % 8;
}

export function rankOf(square: number): number {
  return Math.floor(square / 8);
}

/** Row 0 is rank 8, row 7 is rank 1. */
export function squareName(square: number): string {
  return `${FILES[fileOf(square)]}${8 - rankOf(square)}`;
}

export function parseSquare(name: string): number {
  const file = FILES.indexOf(name[0] ?? "");
  const rank = Number.parseInt(name.slice(1), 10);
  return (8 - rank) * 8 + file;
}

export function isLightSquare(square: number): boolean {
  return (fileOf(square) + rankOf(square)) % 2 === 0;
}

export function opposite(color: Color): Color {
  return color === "w" ? "b" : "w";
}

const KNIGHT_DELTAS: Array<[number, number]> = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

const KING_DELTAS: Array<[number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const ROOK_DIRS: Array<[number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const BISHOP_DIRS: Array<[number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

function onBoard(row: number, file: number): boolean {
  return row >= 0 && row < 8 && file >= 0 && file < 8;
}

function toSquare(row: number, file: number): number {
  return row * 8 + file;
}

function emptyBoard(): Array<Piece | null> {
  return Array.from({ length: 64 }, () => null);
}

export class Chess {
  board: Array<Piece | null> = emptyBoard();
  turn: Color = "w";
  castling: CastlingRights = { wK: true, wQ: true, bK: true, bQ: true };
  ep: number | null = null;
  halfmove = 0;
  fullmove = 1;
  private history: string[] = [START_FEN];

  constructor(fen: string = START_FEN) {
    this.load(fen);
  }

  load(fen: string): void {
    const parts = fen.trim().split(/\s+/);
    const [placement, turn, castling, ep, halfmove, fullmove] = parts;
    this.board = emptyBoard();
    let square = 0;
    for (const char of placement ?? "") {
      if (char === "/") continue;
      if (/[1-8]/.test(char)) {
        square += Number.parseInt(char, 10);
        continue;
      }
      const color: Color = char === char.toUpperCase() ? "w" : "b";
      const type = char.toLowerCase() as PieceType;
      this.board[square] = { type, color };
      square += 1;
    }
    this.turn = turn === "b" ? "b" : "w";
    this.castling = {
      wK: castling?.includes("K") ?? false,
      wQ: castling?.includes("Q") ?? false,
      bK: castling?.includes("k") ?? false,
      bQ: castling?.includes("q") ?? false,
    };
    this.ep = ep && ep !== "-" ? parseSquare(ep) : null;
    this.halfmove = Number.parseInt(halfmove ?? "0", 10) || 0;
    this.fullmove = Number.parseInt(fullmove ?? "1", 10) || 1;
    this.history = [fen];
  }

  clone(): Chess {
    return new Chess(this.fen());
  }

  fen(): string {
    let placement = "";
    for (let row = 0; row < 8; row += 1) {
      let empty = 0;
      for (let file = 0; file < 8; file += 1) {
        const piece = this.board[toSquare(row, file)];
        if (!piece) {
          empty += 1;
          continue;
        }
        if (empty) {
          placement += empty;
          empty = 0;
        }
        const letter = piece.type;
        placement += piece.color === "w" ? letter.toUpperCase() : letter;
      }
      if (empty) placement += empty;
      if (row < 7) placement += "/";
    }
    const rights =
      `${this.castling.wK ? "K" : ""}${this.castling.wQ ? "Q" : ""}${this.castling.bK ? "k" : ""}${this.castling.bQ ? "q" : ""}` ||
      "-";
    const ep = this.ep === null ? "-" : squareName(this.ep);
    return `${placement} ${this.turn} ${rights} ${ep} ${this.halfmove} ${this.fullmove}`;
  }

  kingSquare(color: Color = this.turn): number {
    for (let square = 0; square < 64; square += 1) {
      const piece = this.board[square];
      if (piece?.type === "k" && piece.color === color) return square;
    }
    return -1;
  }

  pieceAt(square: number): Piece | null {
    return this.board[square] ?? null;
  }

  isAttacked(square: number, byColor: Color): boolean {
    if (square < 0 || square > 63) return false;
    const row = rankOf(square);
    const file = fileOf(square);

    // Pawns attack forward diagonally.
    const pawnRow = byColor === "w" ? row + 1 : row - 1;
    for (const fileOffset of [-1, 1]) {
      const f = file + fileOffset;
      if (!onBoard(pawnRow, f)) continue;
      const piece = this.board[toSquare(pawnRow, f)];
      if (piece?.color === byColor && piece.type === "p") return true;
    }

    for (const [dr, dc] of KNIGHT_DELTAS) {
      const r = row + dr;
      const f = file + dc;
      if (!onBoard(r, f)) continue;
      const piece = this.board[toSquare(r, f)];
      if (piece?.color === byColor && piece.type === "n") return true;
    }

    for (const [dr, dc] of KING_DELTAS) {
      const r = row + dr;
      const f = file + dc;
      if (!onBoard(r, f)) continue;
      const piece = this.board[toSquare(r, f)];
      if (piece?.color === byColor && piece.type === "k") return true;
    }

    for (const [dr, dc] of ROOK_DIRS) {
      let r = row + dr;
      let f = file + dc;
      while (onBoard(r, f)) {
        const piece = this.board[toSquare(r, f)];
        if (piece) {
          if (piece.color === byColor && (piece.type === "r" || piece.type === "q")) {
            return true;
          }
          break;
        }
        r += dr;
        f += dc;
      }
    }

    for (const [dr, dc] of BISHOP_DIRS) {
      let r = row + dr;
      let f = file + dc;
      while (onBoard(r, f)) {
        const piece = this.board[toSquare(r, f)];
        if (piece) {
          if (piece.color === byColor && (piece.type === "b" || piece.type === "q")) {
            return true;
          }
          break;
        }
        r += dr;
        f += dc;
      }
    }

    return false;
  }

  isCheck(color: Color = this.turn): boolean {
    const king = this.kingSquare(color);
    return king >= 0 && this.isAttacked(king, opposite(color));
  }

  legalMoves(square?: number): Move[] {
    const pseudo = this.pseudoMoves(this.turn);
    const legal: Move[] = [];
    for (const move of pseudo) {
      if (square !== undefined && move.from !== square) continue;
      const copy = this.clone();
      copy.applyUnchecked(move);
      const king = copy.kingSquare(this.turn);
      if (king < 0 || !copy.isAttacked(king, opposite(this.turn))) {
        legal.push(move);
      }
    }
    return legal;
  }

  movesFrom(square: number): Move[] {
    return this.legalMoves(square);
  }

  private pseudoMoves(color: Color): Move[] {
    const moves: Move[] = [];
    const forward = color === "w" ? -1 : 1;
    const startRow = color === "w" ? 6 : 1;
    const promotionRow = color === "w" ? 0 : 7;

    for (let square = 0; square < 64; square += 1) {
      const piece = this.board[square];
      if (!piece || piece.color !== color) continue;
      const row = rankOf(square);
      const file = fileOf(square);

      const add = (to: number, promotion?: PieceType) => {
        const target = this.board[to] ?? null;
        moves.push({
          from: square,
          to,
          piece,
          captured: target ?? undefined,
          promotion,
          flags: {
            capture: Boolean(target),
            enPassant: false,
            doublePush: false,
          },
        });
      };

      if (piece.type === "p") {
        const oneRow = row + forward;
        if (onBoard(oneRow, file) && !this.board[toSquare(oneRow, file)]) {
          const one = toSquare(oneRow, file);
          if (oneRow === promotionRow) {
            for (const promotion of PROMOTION_PIECES) add(one, promotion);
          } else {
            add(one);
          }
          const twoRow = row + forward * 2;
          if (row === startRow && !this.board[toSquare(twoRow, file)]) {
            const two = toSquare(twoRow, file);
            moves.push({
              from: square,
              to: two,
              piece,
              flags: { capture: false, enPassant: false, doublePush: true },
            });
          }
        }
        for (const dc of [-1, 1]) {
          const captureRow = row + forward;
          const captureFile = file + dc;
          if (!onBoard(captureRow, captureFile)) continue;
          const target = toSquare(captureRow, captureFile);
          const occupant = this.board[target];
          if (occupant && occupant.color !== color) {
            if (captureRow === promotionRow) {
              for (const promotion of PROMOTION_PIECES) add(target, promotion);
            } else {
              add(target);
            }
          } else if (!occupant && this.ep === target) {
            const capturedSquare = target - forward * 8;
            const capturedPawn = this.board[capturedSquare];
            moves.push({
              from: square,
              to: target,
              piece,
              captured: capturedPawn ?? undefined,
              flags: { capture: true, enPassant: true, doublePush: false },
            });
          }
        }
        continue;
      }

      if (piece.type === "n") {
        for (const [dr, dc] of KNIGHT_DELTAS) {
          const r = row + dr;
          const f = file + dc;
          if (!onBoard(r, f)) continue;
          const target = toSquare(r, f);
          const occupant = this.board[target];
          if (occupant?.color === color) continue;
          add(target);
        }
        continue;
      }

      if (piece.type === "k") {
        for (const [dr, dc] of KING_DELTAS) {
          const r = row + dr;
          const f = file + dc;
          if (!onBoard(r, f)) continue;
          const target = toSquare(r, f);
          const occupant = this.board[target];
          if (occupant?.color === color) continue;
          add(target);
        }
        // Castling. The king may not castle out of, through or into check.
        if (color === "w" && square === 60) {
          if (
            this.castling.wK &&
            !this.board[61] &&
            !this.board[62] &&
            this.board[63]?.type === "r" &&
            this.board[63]?.color === "w" &&
            !this.isAttacked(60, "b") &&
            !this.isAttacked(61, "b") &&
            !this.isAttacked(62, "b")
          ) {
            moves.push({
              from: 60,
              to: 62,
              piece,
              flags: { capture: false, enPassant: false, castle: "king", doublePush: false },
            });
          }
          if (
            this.castling.wQ &&
            !this.board[59] &&
            !this.board[58] &&
            !this.board[57] &&
            this.board[56]?.type === "r" &&
            this.board[56]?.color === "w" &&
            !this.isAttacked(60, "b") &&
            !this.isAttacked(59, "b") &&
            !this.isAttacked(58, "b")
          ) {
            moves.push({
              from: 60,
              to: 58,
              piece,
              flags: { capture: false, enPassant: false, castle: "queen", doublePush: false },
            });
          }
        }
        if (color === "b" && square === 4) {
          if (
            this.castling.bK &&
            !this.board[5] &&
            !this.board[6] &&
            this.board[7]?.type === "r" &&
            this.board[7]?.color === "b" &&
            !this.isAttacked(4, "w") &&
            !this.isAttacked(5, "w") &&
            !this.isAttacked(6, "w")
          ) {
            moves.push({
              from: 4,
              to: 6,
              piece,
              flags: { capture: false, enPassant: false, castle: "king", doublePush: false },
            });
          }
          if (
            this.castling.bQ &&
            !this.board[3] &&
            !this.board[2] &&
            !this.board[1] &&
            this.board[0]?.type === "r" &&
            this.board[0]?.color === "b" &&
            !this.isAttacked(4, "w") &&
            !this.isAttacked(3, "w") &&
            !this.isAttacked(2, "w")
          ) {
            moves.push({
              from: 4,
              to: 2,
              piece,
              flags: { capture: false, enPassant: false, castle: "queen", doublePush: false },
            });
          }
        }
        continue;
      }

      const dirs = piece.type === "r" ? ROOK_DIRS : piece.type === "b" ? BISHOP_DIRS : [...ROOK_DIRS, ...BISHOP_DIRS];
      for (const [dr, dc] of dirs) {
        let r = row + dr;
        let f = file + dc;
        while (onBoard(r, f)) {
          const target = toSquare(r, f);
          const occupant = this.board[target];
          if (occupant?.color === color) break;
          add(target);
          if (occupant) break;
          r += dr;
          f += dc;
        }
      }
    }
    return moves;
  }

  private applyUnchecked(move: Move): void {    const { from, to, piece } = move;
    const movingColor = piece.color;
    this.board[from] = null;

    if (move.flags.enPassant) {
      const capturedSquare = to + (movingColor === "w" ? 8 : -8);
      this.board[capturedSquare] = null;
    }

    if (move.flags.castle) {
      if (move.flags.castle === "king") {
        if (movingColor === "w") {
          this.board[63] = null;
          this.board[61] = { type: "r", color: "w" };
        } else {
          this.board[7] = null;
          this.board[5] = { type: "r", color: "b" };
        }
      } else if (movingColor === "w") {
        this.board[56] = null;
        this.board[59] = { type: "r", color: "w" };
      } else {
        this.board[0] = null;
        this.board[3] = { type: "r", color: "b" };
      }
    }

    this.board[to] = move.promotion ? { type: move.promotion, color: movingColor } : { ...piece };

    // Rook/king moves and rook captures invalidate castling rights.
    if (piece.type === "k") {
      if (movingColor === "w") {
        this.castling.wK = false;
        this.castling.wQ = false;
      } else {
        this.castling.bK = false;
        this.castling.bQ = false;
      }
    }
    if (from === 63 || to === 63) this.castling.wK = false;
    if (from === 56 || to === 56) this.castling.wQ = false;
    if (from === 7 || to === 7) this.castling.bK = false;
    if (from === 0 || to === 0) this.castling.bQ = false;

    this.ep = move.flags.doublePush ? from + (movingColor === "w" ? -8 : 8) : null;
    this.halfmove = move.flags.capture || piece.type === "p" ? 0 : this.halfmove + 1;
    if (movingColor === "b") this.fullmove += 1;
    this.turn = opposite(movingColor);
  }

  move(input: MoveInput | string): Move | null {
    const legal = this.legalMoves();
    let match: Move | undefined;

    if (typeof input === "string") {
      const uci = input.replace(/\s/g, "");
      if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uci)) {
        const from = parseSquare(uci.slice(0, 2));
        const to = parseSquare(uci.slice(2, 4));
        const promotion = uci[4]?.toLowerCase() as PieceType | undefined;
        match = legal.find(
          (m) => m.from === from && m.to === to && (!promotion || m.promotion === promotion),
        );
      } else {
        match = legal.find((m) => normalizeSan(this.san(m)) === normalizeSan(input));
      }
    } else {
      const from = typeof input.from === "string" ? parseSquare(input.from) : input.from;
      const to = typeof input.to === "string" ? parseSquare(input.to) : input.to;
      const candidates = legal.filter((m) => m.from === from && m.to === to);
      match = input.promotion
        ? candidates.find((m) => (m.promotion ?? "q") === input.promotion)
        : candidates[0];
    }

    if (!match) return null;
    const san = this.san(match);
    const result: Move = { ...match, san };
    this.applyUnchecked(match);
    result.san = san;
    this.history.push(this.fen());
    return result;
  }

  /** Apply a move that is already known to be legal. Used by the search engine. */
  quickMove(move: Move): Move {
    const san = this.san(move);
    this.applyUnchecked(move);
    this.history.push(this.fen());
    return { ...move, san };
  }

  san(move: Move): string {
    if (move.flags.castle === "king") return this.withCheckSuffix(move, "O-O");
    if (move.flags.castle === "queen") return this.withCheckSuffix(move, "O-O-O");

    const legal = this.legalMoves();
    const piece = move.piece;
    let san = "";
    if (piece.type === "p") {
      if (move.flags.capture) {
        san += `${FILES[fileOf(move.from)]}x`;
      }
      san += squareName(move.to);
      if (move.promotion) san += `=${move.promotion.toUpperCase()}`;
    } else {
      san += piece.type.toUpperCase();
      const rivals = legal.filter(
        (candidate) =>
          candidate.to === move.to &&
          candidate.piece.type === piece.type &&
          candidate.from !== move.from,
      );
      if (rivals.length) {
        const sameFile = rivals.some((candidate) => fileOf(candidate.from) === fileOf(move.from));
        const sameRank = rivals.some((candidate) => rankOf(candidate.from) === rankOf(move.from));
        if (!sameFile) san += FILES[fileOf(move.from)];
        else if (!sameRank) san += 8 - rankOf(move.from);
        else san += squareName(move.from);
      }
      if (move.flags.capture) san += "x";
      san += squareName(move.to);
    }
    return this.withCheckSuffix(move, san);
  }

  private withCheckSuffix(move: Move, base: string): string {
    const copy = this.clone();
    const legal = copy.legalMoves();
    const match = legal.find(
      (m) =>
        m.from === move.from &&
        m.to === move.to &&
        (m.promotion ?? undefined) === (move.promotion ?? undefined),
    );
    if (!match) return base;
    copy.applyUnchecked(match);
    if (!copy.isCheck()) return base;
    return copy.legalMoves().length === 0 ? `${base}#` : `${base}+`;
  }

  status(): GameStatus {
    const inCheck = this.isCheck();
    if (this.legalMoves().length === 0) {
      return inCheck ? "checkmate" : "stalemate";
    }
    if (this.halfmove >= 100) return "fifty-move";
    if (this.isInsufficientMaterial()) return "insufficient";
    return inCheck ? "check" : "playing";
  }

  isGameOver(): boolean {
    return ["checkmate", "stalemate", "fifty-move", "insufficient"].includes(this.status());
  }

  isInsufficientMaterial(): boolean {
    const pieces: Piece[] = [];
    for (const piece of this.board) if (piece) pieces.push(piece);
    if (pieces.length > 4) return false;
    const nonKings = pieces.filter((piece) => piece.type !== "k");
    if (nonKings.length === 0) return true;
    if (nonKings.length === 1 && (nonKings[0].type === "b" || nonKings[0].type === "n")) {
      return true;
    }
    return false;
  }

  pgnMoves(): string[] {
    return this.history;
  }

  moveNumber(): number {
    return this.fullmove;
  }
}

export function normalizeSan(san: string): string {
  return san
    .replace(/[!?]+/g, "")
    .replace(/0-0-0/g, "O-O-O")
    .replace(/0-0/g, "O-O")
    .replace(/e\.p\./gi, "")
    .replace(/\s/g, "");
}

export function parsePgn(pgn: string): { chess: Chess; moves: Move[] } {
  const chess = new Chess();
  const moves: Move[] = [];
  const tokens = pgn
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;.*$/gm, " ")
    .replace(/\d+\.(\.\.)?/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ");
  for (const token of tokens) {
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)) continue;
    if (!token) continue;
    const move = chess.move(token);
    if (!move) {
      throw new Error(`Could not parse move "${token}" at position ${chess.fen()}`);
    }
    moves.push(move);
  }
  return { chess, moves };
}

export function turnLabel(turn: Color): string {
  return turn === "w" ? "White to move" : "Black to move";
}

export function describeMove(move: Move): string {
  return move.san ?? `${squareName(move.from)}${squareName(move.to)}`;
}

export const PIECE_NAMES: Record<PieceType, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

export function materialCount(chess: Chess, color: Color): number {
  let total = 0;
  for (const piece of chess.board) {
    if (piece?.color === color && piece.type !== "k") total += PIECE_VALUE[piece.type];
  }
  return total;
}

const POINTS: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Pieces one side is ahead by, type by type, plus the point difference (White minus Black). */
export function imbalance(board: (Piece | null)[]): { w: PieceType[]; b: PieceType[]; score: number } {
  const count = { w: {} as Record<string, number>, b: {} as Record<string, number> };
  let score = 0;
  for (const piece of board) {
    if (!piece || piece.type === "k") continue;
    count[piece.color][piece.type] = (count[piece.color][piece.type] ?? 0) + 1;
    score += (piece.color === "w" ? 1 : -1) * POINTS[piece.type];
  }
  const result = { w: [] as PieceType[], b: [] as PieceType[], score };
  for (const type of ["q", "r", "b", "n", "p"] as const) {
    const diff = (count.w[type] ?? 0) - (count.b[type] ?? 0);
    const side = diff > 0 ? result.w : result.b;
    for (let i = 0; i < Math.abs(diff); i += 1) side.push(type);
  }
  return result;
}

/**
 * Which pieces travelled between two positions, as [from, to] pairs, so the board
 * can slide them. Captured pieces simply vanish; a promotion slides the pawn.
 */
export function slides(before: (Piece | null)[], after: (Piece | null)[]): [number, number][] {
  const same = (a: Piece | null, b: Piece | null) => a?.type === b?.type && a?.color === b?.color;
  const left: number[] = [];
  const arrived: number[] = [];
  for (let square = 0; square < 64; square += 1) {
    if (same(before[square] ?? null, after[square] ?? null)) continue;
    if (before[square]) left.push(square);
    if (after[square]) arrived.push(square);
  }
  // One move touches at most four squares (castling). Anything bigger is a jump: snap.
  if (left.length + arrived.length > 4) return [];
  const pairs: [number, number][] = [];
  for (const to of arrived) {
    const piece = after[to]!;
    let index = left.findIndex((from) => from !== to && same(before[from]!, piece));
    // Promotion: the pawn that left becomes the piece that arrived.
    if (index < 0) {
      index = left.findIndex(
        (from) => from !== to && before[from]!.type === "p" && before[from]!.color === piece.color && rankOf(to) % 7 === 0,
      );
    }
    if (index < 0) continue;
    pairs.push([left[index]!, to]);
    left.splice(index, 1);
  }
  return pairs;
}

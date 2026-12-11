// Shared helpers for the content scripts: load the app's own TypeScript modules
// from Node (type stripping + an "@/..." alias hook) and check chess data with
// the same rules engine the UI uses (src/lib/chess.ts).
import { statSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const WEB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SRC_ROOT = join(WEB_ROOT, "src");
export const CONTENT_DIR = join(SRC_ROOT, "lib", "content");

const ALIAS_EXTENSIONS = ["", ".ts", ".tsx", ".mjs", ".js", "/index.ts", "/index.tsx"];

// Vite resolves "@/..." to src/. Node does not, so map it here. Type-only imports
// are erased by Node's type stripping and never reach this hook.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = join(SRC_ROOT, specifier.slice(2));
      const found = ALIAS_EXTENSIONS.map((ext) => base + ext).find((candidate) =>
        statSync(candidate, { throwIfNoEntry: false })?.isFile(),
      );
      if (found) return nextResolve(pathToFileURL(found).href, context);
    }
    return nextResolve(specifier, context);
  },
});

/** The files fixers edit, keyed by the short names the scripts accept in --file. */
export const CONTENT_FILES = {
  lessons: "lessons.ts",
  puzzles: "puzzles.ts",
  openings: "openings.ts",
  vault: "vault.ts",
  library: "library.ts",
};

export async function loadContent() {
  const load = (path) => import(pathToFileURL(join(SRC_ROOT, path)).href);
  const [chess, types, lessons, puzzles, openings, vault, library, replay] = await Promise.all([
    load("lib/chess.ts"),
    load("lib/content/types.ts"),
    load("lib/content/lessons.ts"),
    load("lib/content/puzzles.ts"),
    load("lib/content/openings.ts"),
    load("lib/content/vault.ts"),
    load("lib/content/library.ts"),
    load("lib/replay.ts"),
  ]);
  return { chess, types, lessons, puzzles, openings, vault, library, replay };
}

/** Parse CLI flags of the form --name value, --name=value and boolean --name. */
export function parseArgs(argv, { booleans = [], multi = [] } = {}) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--") continue; // package managers may forward a literal "--"
    if (!token.startsWith("--")) throw new Error(`Unexpected argument "${token}"`);
    const eq = token.indexOf("=");
    const name = token.slice(2, eq < 0 ? undefined : eq);
    let value;
    if (booleans.includes(name)) {
      value = eq < 0 ? true : token.slice(eq + 1) !== "false";
    } else if (eq >= 0) {
      value = token.slice(eq + 1);
    } else {
      value = argv[index + 1];
      index += 1;
      if (value === undefined) throw new Error(`Missing value for --${name}`);
    }
    if (multi.includes(name)) {
      options[name] = [...(options[name] ?? []), ...String(value).split(",").filter(Boolean)];
    } else {
      options[name] = value;
    }
  }
  return options;
}

// ── Chess helpers ─────────────────────────────────────────────────────────

const SQUARE_RE = /^[a-h][1-8]$/;
export const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
// A SAN-looking token: castling or piece/pawn moves, optional check and annotation glyphs.
export const SAN_TOKEN_RE =
  /^(?:O-O(?:-O)?|0-0(?:-0)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8](?:=?[QRBN])?)[+#]?[!?]*$/;

export function isSquare(name) {
  return typeof name === "string" && SQUARE_RE.test(name);
}

/**
 * Structural and legal-position checks for a FEN. Returns a list of problems
 * (empty when the FEN is a legal chess position the app can load).
 */
export function fenProblems(fen, Chess) {
  const problems = [];
  if (typeof fen !== "string" || !fen.trim()) return ["FEN is empty"];
  const fields = fen.trim().split(/\s+/);
  if (fields.length !== 6) problems.push(`FEN must have 6 fields, found ${fields.length}`);
  const [placement = "", turn, castling, ep, halfmove, fullmove] = fields;
  const ranks = placement.split("/");
  if (ranks.length !== 8) {
    problems.push(`placement must have 8 ranks, found ${ranks.length}`);
    return problems;
  }
  for (const [index, rank] of ranks.entries()) {
    if (!/^[pnbrqkPNBRQK1-8]+$/.test(rank)) {
      problems.push(`rank ${8 - index} "${rank}" has invalid characters`);
      continue;
    }
    const width = [...rank].reduce((sum, char) => sum + (/\d/.test(char) ? Number(char) : 1), 0);
    if (width !== 8) problems.push(`rank ${8 - index} "${rank}" covers ${width} squares, not 8`);
    if (/\d\d/.test(rank)) problems.push(`rank ${8 - index} "${rank}" has adjacent digits`);
  }
  if (problems.length) return problems;
  if (turn !== "w" && turn !== "b") problems.push(`side to move "${turn}" must be w or b`);
  if (!/^(-|K?Q?k?q?)$/.test(castling ?? "") || castling === "")
    problems.push(`castling field "${castling}" is malformed`);
  if (!/^(-|[a-h][36])$/.test(ep ?? "")) problems.push(`en-passant field "${ep}" is malformed`);
  if (!/^\d+$/.test(halfmove ?? ""))
    problems.push(`halfmove clock "${halfmove}" is not a non-negative integer`);
  if (!/^[1-9]\d*$/.test(fullmove ?? ""))
    problems.push(`fullmove number "${fullmove}" is not a positive integer`);
  if (problems.length) return problems;

  const chess = new Chess(fen);
  const board = chess.board;
  const at = (name) => board[(8 - Number(name[1])) * 8 + "abcdefgh".indexOf(name[0])] ?? null;
  const is = (name, color, type) => at(name)?.color === color && at(name)?.type === type;
  const count = (color, type) =>
    board.filter((piece) => piece?.color === color && (!type || piece.type === type)).length;

  for (const color of ["w", "b"]) {
    const side = color === "w" ? "White" : "Black";
    const kings = count(color, "k");
    if (kings !== 1) problems.push(`${side} has ${kings} kings (must be exactly 1)`);
    const pawns = count(color, "p");
    if (pawns > 8) problems.push(`${side} has ${pawns} pawns`);
    if (count(color) > 16) problems.push(`${side} has ${count(color)} pieces`);
    const extra =
      Math.max(0, count(color, "q") - 1) +
      Math.max(0, count(color, "r") - 2) +
      Math.max(0, count(color, "b") - 2) +
      Math.max(0, count(color, "n") - 2);
    if (pawns + extra > 8)
      problems.push(`${side} has more promoted pieces than missing pawns allow`);
  }
  for (const file of "abcdefgh") {
    if (at(`${file}1`)?.type === "p" || at(`${file}8`)?.type === "p")
      problems.push(`pawn on the first/last rank (${file}1/${file}8)`);
  }
  if (problems.length) return problems;

  const mover = chess.turn;
  const waiting = mover === "w" ? "b" : "w";
  if (chess.isCheck(waiting))
    problems.push(
      `${waiting === "w" ? "White" : "Black"} is in check but it is ${mover === "w" ? "White" : "Black"}'s move`,
    );

  if (castling.includes("K") && !(is("e1", "w", "k") && is("h1", "w", "r")))
    problems.push("castling right K needs a white king on e1 and rook on h1");
  if (castling.includes("Q") && !(is("e1", "w", "k") && is("a1", "w", "r")))
    problems.push("castling right Q needs a white king on e1 and rook on a1");
  if (castling.includes("k") && !(is("e8", "b", "k") && is("h8", "b", "r")))
    problems.push("castling right k needs a black king on e8 and rook on h8");
  if (castling.includes("q") && !(is("e8", "b", "k") && is("a8", "b", "r")))
    problems.push("castling right q needs a black king on e8 and rook on a8");

  if (ep !== "-") {
    const file = ep[0];
    const expectRank = mover === "w" ? "6" : "3";
    if (ep[1] !== expectRank) {
      problems.push(
        `en-passant square ${ep} is impossible with ${mover === "w" ? "White" : "Black"} to move (must be on rank ${expectRank})`,
      );
    } else {
      const pawnSquare = `${file}${mover === "w" ? 5 : 4}`;
      const origin = `${file}${mover === "w" ? 7 : 2}`;
      if (!is(pawnSquare, waiting, "p"))
        problems.push(
          `en-passant square ${ep} but no ${waiting === "w" ? "white" : "black"} pawn on ${pawnSquare}`,
        );
      if (at(ep) || at(origin))
        problems.push(`en-passant square ${ep} requires ${ep} and ${origin} to be empty`);
    }
  }

  const roundTrip = chess.fen();
  if (roundTrip !== fen.trim().split(/\s+/).join(" "))
    problems.push(`FEN does not round-trip through chess.ts (normalises to "${roundTrip}")`);
  return problems;
}

/** "e7e5" style UCI for a chess.ts Move. */
export function moveToUci(move, squareName) {
  return `${squareName(move.from)}${squareName(move.to)}${move.promotion ?? ""}`;
}

/**
 * Resolve a SAN string exactly the way the UI does (normalizeSan equality with
 * the engine's own SAN). When it fails, explain whether the move is illegal or
 * merely written differently (missing "+", wrong disambiguation, ...).
 */
export function resolveSan(chess, san, lib) {
  const { normalizeSan, squareName } = lib;
  const legal = chess.legalMoves();
  const bare = bareSans(chess, lib);
  const loose = (text) => normalizeSan(text).replace(/[+#x=]/g, "");
  const wanted = loose(san);
  // Only moves with the same bare shape can match, so the expensive full SAN
  // (with its check suffix) is computed for those alone.
  const sameShape = legal
    .filter((_, index) => loose(bare[index]) === wanted)
    .map((move) => ({ move, san: chess.san(move) }));
  const exact = sameShape.find((entry) => normalizeSan(entry.san) === normalizeSan(san));
  if (exact)
    return { ok: true, move: exact.move, san: exact.san, uci: moveToUci(exact.move, squareName) };
  if (sameShape.length) {
    const [entry] = sameShape;
    const claimsCapture = normalizeSan(san).includes("x");
    const capture = entry.move.flags.capture;
    const message =
      claimsCapture && !capture
        ? `"${san}" claims a capture but ${squareName(entry.move.to)} is empty; the legal move is "${entry.san}"`
        : !claimsCapture && capture
          ? `"${san}" omits the capture; the legal move is "${entry.san}"`
          : `"${san}" is legal but must be written "${entry.san}" (the UI compares exact SAN)`;
    return {
      ok: false,
      kind: "notation",
      canonical: entry.san,
      uci: moveToUci(entry.move, squareName),
      message,
    };
  }
  // Same piece and destination with a different disambiguation.
  const shape = /^([KQRBN])[a-h]?[1-8]?x?([a-h][1-8])/.exec(normalizeSan(san));
  if (shape) {
    const candidates = legal.filter(
      (move) => move.piece.type === shape[1].toLowerCase() && squareName(move.to) === shape[2],
    );
    if (candidates.length === 1) {
      const canonical = chess.san(candidates[0]);
      return {
        ok: false,
        kind: "notation",
        canonical,
        uci: moveToUci(candidates[0], squareName),
        message: `"${san}" must be written "${canonical}"`,
      };
    }
  }
  return { ok: false, kind: "illegal", message: `"${san}" is not a legal move in ${chess.fen()}` };
}

/** Resolve a UCI move string; returns the move and its canonical SAN. */
export function resolveUci(chess, uci, lib) {
  const { parseSquare, squareName } = lib;
  if (!UCI_RE.test(uci))
    return {
      ok: false,
      kind: "format",
      message: `"${uci}" is not UCI (expected e.g. e2e4 or e7e8q)`,
    };
  const from = parseSquare(uci.slice(0, 2));
  const to = parseSquare(uci.slice(2, 4));
  const promotion = uci[4];
  const candidates = chess.legalMoves().filter((move) => move.from === from && move.to === to);
  if (!candidates.length)
    return {
      ok: false,
      kind: "illegal",
      message: `"${uci}" is not a legal move in ${chess.fen()}`,
    };
  const move = promotion ? candidates.find((item) => item.promotion === promotion) : candidates[0];
  if (!move)
    return { ok: false, kind: "illegal", message: `"${uci}" promotes to an impossible piece` };
  return {
    ok: true,
    move,
    san: chess.san(move),
    uci: moveToUci(move, squareName),
    promotionUnspecified: !promotion && Boolean(move.promotion),
  };
}

/**
 * Strict move-text parser for PGN movetext and trap lines: checks move numbers
 * and that every SAN token is exactly what chess.ts produces.
 * Returns { moves: [{san, uci, fenBefore, fenAfter, ply}], problems, chess }.
 */
export function parseMoveText(text, lib, startFen) {
  const { Chess, squareName } = lib;
  const chess = new Chess(startFen);
  const problems = [];
  const moves = [];
  const cleaned = text
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;.*$/gm, " ")
    .replace(/\$\d+/g, " ")
    .trim();
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  let expectNumber = true;
  for (const raw of tokens) {
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(raw)) continue;
    let token = raw;
    const numbered = /^(\d+)(\.{1,3})(.*)$/.exec(token);
    if (numbered) {
      const number = Number(numbered[1]);
      const black = numbered[2].length === 3;
      const expectedNumber = chess.fullmove;
      if (number !== expectedNumber || black !== (chess.turn === "b")) {
        problems.push(
          `move number "${numbered[1]}${numbered[2]}" does not match the position (${expectedNumber}${chess.turn === "w" ? "." : "..."} expected)`,
        );
      }
      token = numbered[3];
      expectNumber = false;
      if (!token) continue;
    } else if (chess.turn === "w" && expectNumber && moves.length > 0) {
      problems.push(`missing move number before "${raw}"`);
    }
    const fenBefore = chess.fen();
    const resolved = resolveSan(chess, token, lib);
    if (!resolved.ok) {
      problems.push(
        `ply ${moves.length + 1} (${chess.fullmove}${chess.turn === "w" ? "." : "..."}${token}): ${resolved.message}`,
      );
      return { moves, problems, chess, failed: true };
    }
    const applied = chess.quickMove(resolved.move);
    moves.push({
      san: applied.san,
      written: token,
      uci: moveToUci(applied, squareName),
      move: resolved.move,
      fenBefore,
      fenAfter: chess.fen(),
      ply: moves.length + 1,
    });
    expectNumber = chess.turn === "w";
  }
  return { moves, problems, chess, failed: false };
}

/** The token list src/lib/chess.ts parsePgn() feeds to chess.move(), reproduced without replaying. */
export function uiPgnTokens(pgn) {
  return pgn
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;.*$/gm, " ")
    .replace(/\d+\.(\.\.)?/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((token) => token && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token));
}

/** Legal moves that deliver checkmate in this position, as SAN. */
export function matingMoves(chess) {
  return chess
    .legalMoves()
    .map((move) => chess.san(move))
    .filter((san) => san.endsWith("#"));
}

export function sideName(color) {
  return color === "w" ? "White" : "Black";
}

/**
 * SAN without the check suffix for every legal move, computed from one legal
 * move list (chess.san() regenerates it per move, which is too slow for the
 * prose scans). Mirrors the disambiguation rules in chess.ts.
 */
export function bareSans(chess, lib) {
  const { squareName } = lib;
  const legal = chess.legalMoves();
  return legal.map((move) => {
    if (move.flags.castle) return move.flags.castle === "king" ? "O-O" : "O-O-O";
    const to = squareName(move.to);
    const from = squareName(move.from);
    if (move.piece.type === "p") {
      return `${move.flags.capture ? `${from[0]}x` : ""}${to}${move.promotion ? `=${move.promotion.toUpperCase()}` : ""}`;
    }
    const rivals = legal.filter(
      (other) =>
        other.to === move.to && other.piece.type === move.piece.type && other.from !== move.from,
    );
    let prefix = "";
    if (rivals.length) {
      const sameFile = rivals.some((other) => squareName(other.from)[0] === from[0]);
      const sameRank = rivals.some((other) => squareName(other.from)[1] === from[1]);
      prefix = !sameFile ? from[0] : !sameRank ? from[1] : from;
    }
    return `${move.piece.type.toUpperCase()}${prefix}${move.flags.capture ? "x" : ""}${to}`;
  });
}

const DIRECTIONS = {
  r: [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
  b: [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ],
};

/** Does the piece standing on `from` attack `target` on this board (respecting blockers)? */
export function pieceAttacks(board, from, target) {
  const piece = board[from];
  if (!piece) return false;
  const row = Math.floor(from / 8);
  const file = from % 8;
  const targetRow = Math.floor(target / 8);
  const targetFile = target % 8;
  const dr = targetRow - row;
  const df = targetFile - file;
  switch (piece.type) {
    case "p":
      return dr === (piece.color === "w" ? -1 : 1) && Math.abs(df) === 1;
    case "n":
      return (
        (Math.abs(dr) === 2 && Math.abs(df) === 1) || (Math.abs(dr) === 1 && Math.abs(df) === 2)
      );
    case "k":
      return Math.max(Math.abs(dr), Math.abs(df)) === 1;
    default: {
      const dirs = piece.type === "q" ? [...DIRECTIONS.r, ...DIRECTIONS.b] : DIRECTIONS[piece.type];
      const stepR = Math.sign(dr);
      const stepF = Math.sign(df);
      if (!dirs.some(([a, b]) => a === stepR && b === stepF)) return false;
      if (stepR !== 0 && stepF !== 0 && Math.abs(dr) !== Math.abs(df)) return false;
      let r = row + stepR;
      let f = file + stepF;
      while (r !== targetRow || f !== targetFile) {
        if (board[r * 8 + f]) return false;
        r += stepR;
        f += stepF;
      }
      return true;
    }
  }
}

/**
 * Classify the check a move gives: null (no check), "direct" (the moved piece
 * checks), "discovered" (only another piece checks) or "double".
 */
export function checkKind(chess, move) {
  const after = chess.clone();
  after.quickMove(move);
  if (!after.isCheck()) return null;
  const king = after.kingSquare(after.turn);
  const checkers = [];
  after.board.forEach((piece, square) => {
    if (piece && piece.color !== after.turn && pieceAttacks(after.board, square, king))
      checkers.push(square);
  });
  const moved =
    checkers.includes(move.to) ||
    (move.flags.castle && checkers.some((square) => after.board[square]?.type === "r"));
  if (checkers.length > 1) return "double";
  return moved ? "direct" : "discovered";
}

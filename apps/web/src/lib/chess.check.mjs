// Run: node src/lib/chess.check.mjs
import assert from "node:assert/strict";
import { Chess, imbalance, slides, squareName } from "./chess.ts";

const moved = (fen, san) => {
  const chess = new Chess(fen);
  const before = [...chess.board];
  chess.move(san);
  return slides(before, chess.board).map(([a, b]) => squareName(a) + squareName(b)).sort();
};

assert.deepEqual(moved(undefined, "e4"), ["e2e4"]);
assert.deepEqual(moved("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "O-O"), ["e1g1", "h1f1"]);
assert.deepEqual(moved("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "exd5"), ["e4d5"]);
assert.deepEqual(moved("4k3/P7/8/8/8/8/8/4K3 w - - 0 1", "a8=Q+"), ["a7a8"]);
assert.deepEqual(moved("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2", "exd6"), ["e5d6"]);
// Take back after a recapture: the knight goes home, the pawn just reappears.
const pair = (fromFen, toFen) => slides(new Chess(fromFen).board, new Chess(toFen).board).map(([a, b]) => squareName(a) + squareName(b));
assert.deepEqual(pair("rnbqkbnr/pppp1ppp/8/8/3N4/8/PPP1PPPP/RNBQKB1R b KQkq - 0 3", "rnbqkbnr/pppp1ppp/8/4p3/3P4/5N2/PPP1PPPP/RNBQKB1R b KQkq - 1 2"), ["d4f3"]);
// A lesson jumping to an unrelated position must not morph a rook into a bishop.
assert.deepEqual(pair("R3k3/8/8/8/8/8/8/4K3 w - - 0 1", "4k3/8/8/8/8/8/8/2B1K3 w - - 0 1"), []);
assert.deepEqual(slides(new Chess().board, new Chess("8/8/8/8/8/8/8/k6K w - - 0 1").board), []);

const even = imbalance(new Chess().board);
assert.deepEqual(even, { w: [], b: [], score: 0 });
const up = imbalance(new Chess("4k3/8/8/8/8/8/1p6/RN2K3 w - - 0 1").board);
assert.deepEqual(up, { w: ["r", "n"], b: ["p"], score: 7 });

console.log("ok · slides and imbalance");

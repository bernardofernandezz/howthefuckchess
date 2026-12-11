// Run: node scripts/lib/content.check.mjs
import assert from "node:assert/strict";

import {
  checkKind,
  fenProblems,
  loadContent,
  matingMoves,
  parseMoveText,
  resolveSan,
  resolveUci,
  uiPgnTokens,
} from "./content.mjs";

const { chess: lib, puzzles } = await loadContent();
const { Chess, START_FEN } = lib;
const problems = (fen) => fenProblems(fen, Chess);

// Legal positions pass.
assert.deepEqual(problems(START_FEN), []);
assert.deepEqual(problems("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1"), []);
assert.deepEqual(problems("r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 3 20"), []);

// Structural and legality failures are reported.
assert.match(problems("4k3/8/8/8/8/8/8/4K3 w - - 0")[0], /6 fields/);
assert.match(problems("4k3/8/8/8/8/8/8/4K2 w - - 0 1")[0], /covers 7 squares/);
assert.ok(problems("8/8/8/8/8/8/8/4K3 w - - 0 1").some((text) => /Black has 0 kings/.test(text)));
assert.ok(
  problems("4k3/8/8/8/8/8/8/4KK2 w - - 0 1").some((text) => /White has 2 kings/.test(text)),
);
assert.ok(problems("4k2P/8/8/8/8/8/8/4K3 w - - 0 1").some((text) => /first\/last rank/.test(text)));
assert.ok(
  problems("4k3/8/8/8/8/8/8/4R1K1 w - - 0 1").some((text) =>
    /Black is in check but it is White's move/.test(text),
  ),
);
assert.ok(problems("4k3/8/8/8/8/8/8/4K3 w K - 0 1").some((text) => /castling right K/.test(text)));
assert.ok(
  problems("4k3/8/8/3pP3/8/8/8/4K3 w - e6 0 1").some((text) => /no black pawn on e5/.test(text)),
);
assert.ok(problems("4k3/8/8/3pP3/8/8/8/4K3 w - d3 0 1").some((text) => /rank 6/.test(text)));
assert.ok(problems("4k3/8/8/8/8/8/8/4K3 w qK - 0 1").some((text) => /malformed/.test(text)));

// SAN is resolved exactly like the UI does, with a useful reason when it is not.
const fork = new Chess("3k4/2q5/8/8/3N4/8/8/4K3 w - - 0 1");
assert.equal(resolveSan(fork, "Ne6+", lib).ok, true);
assert.equal(resolveSan(fork, "Ne6", lib).kind, "notation");
assert.equal(resolveSan(fork, "Nf7+", lib).kind, "illegal");
assert.match(
  resolveSan(new Chess("4k3/8/8/8/8/8/8/Q3K3 w - - 0 1"), "Qxa8+", lib).message,
  /claims a capture/,
);
assert.equal(resolveUci(fork, "d4e6", lib).san, "Ne6+");
assert.equal(
  resolveUci(new Chess("4k3/1P6/8/8/8/8/8/4K3 w - - 0 1"), "b7b8", lib).promotionUnspecified,
  true,
);

// Move text: numbering and SAN are both checked.
const good = parseMoveText("1.e4 e5 2.Nf3 Nc6 3.Bc4", lib, START_FEN);
assert.deepEqual(good.problems, []);
assert.equal(good.moves.length, 5);
assert.match(parseMoveText("1.e4 e5 3.Nf3", lib, START_FEN).problems[0], /move number/);
assert.ok(parseMoveText("1.e4 e5 2.Nf6", lib, START_FEN).failed);
assert.deepEqual(uiPgnTokens("1.e4 e5 2.Nf3 1-0"), ["e4", "e5", "Nf3"]);

// Mates and check types.
assert.deepEqual(matingMoves(new Chess("6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1")), ["Qd8#"]);
const discovered = new Chess("3qk3/8/8/4N3/8/8/8/4R1K1 w - - 0 1");
assert.equal(checkKind(discovered, resolveSan(discovered, "Nf7+", lib).move), "discovered");
assert.equal(checkKind(fork, resolveSan(fork, "Ne6+", lib).move), "direct");
const double = new Chess("4k3/8/8/8/8/8/4N3/4R1K1 w - - 0 1");
assert.equal(checkKind(double, resolveSan(double, "Nd4+", lib).move), "discovered");
assert.equal(checkKind(double, resolveSan(double, "Nf4+", lib).move), "discovered");
const both = new Chess("4k3/8/8/8/8/8/4B3/4R1K1 w - - 0 1");
assert.equal(checkKind(both, resolveSan(both, "Bb5+", lib).move), "double");

// Puzzle answers: the main line, an alternate that branches off, and moves in no line.
const { answerPuzzle, openLines } = puzzles;
const branching = {
  solution: ["a1a2", "b1b2", "a2a3", "b2b3", "a3a4"],
  alternates: [["a1a2", "b1b2", "a2h2"], ["a1a8"]],
};
assert.deepEqual(answerPuzzle(branching, [], "a1a2"), { reply: "b1b2" });
assert.equal(answerPuzzle(branching, [], "a1a8").reply, undefined); // solved at once
assert.equal(answerPuzzle(branching, [], "a1a7"), null);
assert.deepEqual(answerPuzzle(branching, ["a1a2", "b1b2"], "a2a3"), { reply: "b2b3" });
assert.equal(answerPuzzle(branching, ["a1a2", "b1b2"], "a2h2").reply, undefined);
assert.equal(answerPuzzle(branching, ["a1a2", "b1b2", "a2a3", "b2b3"], "a2h2"), null); // only valid earlier
assert.equal(answerPuzzle({ solution: ["b7a8q"] }, [], "b7a8r"), null);
assert.equal(openLines(branching, branching.solution).length, 0);

console.log("ok · fen, san, move text, mates, check kinds, puzzle answers");

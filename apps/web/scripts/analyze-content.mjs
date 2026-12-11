#!/usr/bin/env node
// Deep engine analysis of the chess content with Stockfish (npm "stockfish").
// Slow and not part of CI; use it when writing or fixing content.
//
//   pnpm --filter web analyze:content                               # everything, JSON to $TMPDIR/content-analysis.json
//   pnpm --filter web analyze:content --file puzzles --id skewer    # one item, quick re-check
//   pnpm --filter web analyze:content --depth 24 --multipv 8 --out report.json
//
// Options
//   --file <lessons|puzzles|openings|vault>[,...]   limit to some content files
//   --id <id>[,...]          puzzle id, lesson id, step id, chapter id, opening id, opening line id or vault game id
//   --depth <n>              search depth for every decision position (default 22)
//   --movetime <ms>          also cap each search by time (not reproducible; default off)
//   --curve-depth <n>        depth for the per-move eval curve of opening lines (default 16)
//   --multipv <n>            lines searched per decision position (default 5; widened automatically when ties remain)
//   --margin <cp>            "equally good" margin when the position is decisive (default 50)
//   --quiet-margin <cp>      "equally good" margin in balanced positions (default 30)
//   --workers <n>            engine processes (default 1; each takes a full CPU core and several hundred MB)
//   --threads <n>            threads per engine (default 1; >1 needs --engine full and is not reproducible)
//   --hash <mb>              hash per engine (default 64)
//   --engine <flavor>        single | full | lite-single | lite (default single: full network, one thread)
//   --out <file>             JSON report path
//   --json                   print the JSON report to stdout instead of the summary
import { tmpdir } from "node:os";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  CONTENT_FILES,
  SAN_TOKEN_RE,
  fenProblems,
  loadContent,
  parseArgs,
  parseMoveText,
  resolveSan,
  resolveUci,
  sideName,
} from "./lib/content.mjs";
import { EnginePool, formatScore, negate, scoreValue } from "./lib/engine.mjs";

const ANALYSED_FILES = ["lessons", "puzzles", "openings", "vault"];
const USAGE =
  "Usage: node scripts/analyze-content.mjs [--file lessons|puzzles|openings|vault] [--id <id>] [--depth 22] [--multipv 5] [--workers N] [--out file] [--json]  (see the header of this file for every option)";

let options;
try {
  options = parseArgs(process.argv.slice(2), { booleans: ["json", "help"], multi: ["file", "id"] });
} catch (failure) {
  console.error(`${failure.message}\n${USAGE}`);
  process.exit(2);
}
if (options.help) {
  console.log(USAGE);
  process.exit(0);
}
for (const file of options.file ?? []) {
  if (!ANALYSED_FILES.includes(file)) {
    console.error(`--file must be one of ${ANALYSED_FILES.join(", ")} (got "${file}")`);
    process.exit(2);
  }
}

const int = (value, fallback, min = 1) => {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min) {
    console.error(`Expected an integer ≥ ${min}, got "${value}"`);
    process.exit(2);
  }
  return number;
};

const settings = {
  depth: int(options.depth, 22),
  movetime: options.movetime === undefined ? undefined : int(options.movetime, undefined),
  curveDepth: int(options["curve-depth"], 16),
  multipv: int(options.multipv, 5),
  marginCp: int(options.margin, 50, 0),
  quietMarginCp: int(options["quiet-margin"], 30, 0),
  decisiveCp: 300,
  tacticalMate: 5,
  badDropCp: 75,
  blunderCp: 120,
  distractorGapCp: 150,
  workers: int(options.workers, 1),
  threads: int(options.threads, 1),
  hash: int(options.hash, 64),
  engine: options.engine ?? "single",
};
const outPath = resolve(process.cwd(), options.out ?? join(tmpdir(), "content-analysis.json"));

const content = await loadContent();
const lib = content.chess;
const { Chess, START_FEN, imbalance } = lib;
const { CHAPTERS } = content.lessons;
const { PUZZLES, answerPuzzle, puzzleLines } = content.puzzles;
const { OPENINGS } = content.openings;
const { VAULT_GAMES } = content.vault;
const { replayPosition } = content.replay;

const wantFile = (file) => !options.file?.length || options.file.includes(file);
const wantId = (...ids) => !options.id?.length || ids.some((id) => id && options.id.includes(id));

const pool = new EnginePool({
  flavor: settings.engine,
  workers: settings.workers,
  threads: settings.threads,
  hash: settings.hash,
});
const issues = [];
const records = { puzzles: [], lessons: [], vault: [], openings: [] };
const log = (message) => {
  if (!options.json || process.stderr.isTTY) process.stderr.write(`${message}\n`);
};

function issue(severity, file, item, code, message, details) {
  issues.push({
    severity,
    file: CONTENT_FILES[file],
    item,
    code,
    message,
    ...(details ? { details } : {}),
  });
}

// ── Score helpers ─────────────────────────────────────────────────────────

const decisive = (score) =>
  score?.mate !== undefined ? score.mate > 0 : score?.cp >= settings.decisiveCp;
const losing = (score) =>
  score?.mate !== undefined ? score.mate <= 0 : score?.cp <= -settings.decisiveCp;

/** Is `other` as good as `best` for the side to move? (both from that side's point of view) */
function equallyGood(best, other) {
  if (!best || !other) return false;
  if (best.mate !== undefined && best.mate > 0)
    return other.mate !== undefined && other.mate > 0 && other.mate <= best.mate;
  if (best.mate !== undefined) return other.mate !== undefined && other.mate <= best.mate; // being mated: only an equally long resistance ties
  if (other.mate !== undefined) return other.mate > 0;
  const margin = decisive(best) || losing(best) ? settings.marginCp : settings.quietMarginCp;
  return best.cp - other.cp <= margin;
}

const fmt = formatScore;
const whiteView = (score, turn) => (turn === "w" ? score : negate(score));

function sanLine(fen, pv, max = 10) {
  const chess = new Chess(fen);
  const sans = [];
  for (const uci of pv.slice(0, max)) {
    const resolved = resolveUci(chess, uci, lib);
    if (!resolved.ok) break;
    sans.push(resolved.san);
    chess.quickMove(resolved.move);
  }
  const numbered = [];
  const start = new Chess(fen);
  let number = start.fullmove;
  let turn = start.turn;
  sans.forEach((san, index) => {
    if (turn === "w") numbered.push(`${number}.${san}`);
    else numbered.push(index === 0 ? `${number}...${san}` : san);
    if (turn === "b") number += 1;
    turn = turn === "w" ? "b" : "w";
  });
  return numbered.join(" ");
}

function applyUci(fen, uci) {
  const chess = new Chess(fen);
  const resolved = resolveUci(chess, uci, lib);
  if (!resolved.ok) throw new Error(`${uci} is illegal in ${fen}`);
  chess.quickMove(resolved.move);
  return { fen: chess.fen(), san: resolved.san };
}

/** Stockfish exits on impossible positions, so screen the FEN before searching. */
async function search(fen, extra = {}) {
  const problems = fenProblems(fen, Chess);
  if (problems.length) throw new Error(`illegal position ${fen}: ${problems.join("; ")}`);
  return pool.analyse(fen, {
    depth: settings.depth,
    movetime: settings.movetime,
    multipv: 1,
    ...extra,
  });
}

/**
 * Rank the moves of a position: the top lines plus every move in `needed`.
 * MultiPV widens while the last line is still tied with the best, so every
 * equally good move is listed.
 */
async function rankMoves(fen, needed = [], depth = settings.depth) {
  const chess = new Chess(fen);
  const legalCount = chess.legalMoves().length;
  let multipv = Math.min(settings.multipv, legalCount);
  let result = await search(fen, { multipv, depth });
  // Ties only matter exhaustively when the position is decisive (puzzle-like); in
  // balanced or dead-drawn positions dozens of moves tie and listing a few is enough.
  const cap = () => (decisive(result.lines[0].score) ? 40 : settings.multipv * 2);
  while (
    result.lines.length &&
    result.lines.length < legalCount &&
    multipv < cap() &&
    equallyGood(result.lines[0].score, result.lines.at(-1).score)
  ) {
    multipv = Math.min(legalCount, multipv * 2, cap());
    result = await search(fen, { multipv, depth });
  }
  const toMove = (line) => {
    const resolved = resolveUci(new Chess(fen), line.pv[0], lib);
    return {
      uci: resolved.uci ?? line.pv[0],
      san: resolved.san ?? line.pv[0],
      score: line.score,
      value: scoreValue(line.score),
      pv: sanLine(fen, line.pv),
      depth: line.depth,
    };
  };
  const moves = result.lines.map(toMove);
  const missing = needed.filter(
    (uci) => !moves.some((move) => move.uci === uci || move.uci === uci.slice(0, 4)),
  );
  if (missing.length) {
    const extra = await search(fen, { multipv: missing.length, searchmoves: missing, depth });
    for (const line of extra.lines) moves.push({ ...toMove(line), searched: true });
  }
  moves.sort((a, b) => b.value - a.value);
  const exhaustive = result.lines.length >= legalCount;
  return { fen, turn: chess.turn, legalCount, best: moves[0], moves, exhaustive, multipv };
}

const findMove = (ranking, uci) =>
  ranking.moves.find((move) => move.uci === uci || move.uci.slice(0, 4) === uci.slice(0, 4));
const brief = (move) =>
  move ? { san: move.san, uci: move.uci, eval: fmt(move.score), pv: move.pv } : null;

// ── Puzzles ───────────────────────────────────────────────────────────────

async function analysePuzzle(puzzle) {
  const file = "puzzles";
  const item = puzzle.id;
  const record = { id: puzzle.id, theme: puzzle.theme, fen: puzzle.fen, plies: [], verdict: "ok" };
  const solver = new Chess(puzzle.fen).turn;
  const flag = (severity, code, message, details) => {
    if (severity === "error") record.verdict = "broken";
    issue(severity, file, item, code, message, details);
  };
  const seen = new Set();
  for (const [lineIndex, line] of puzzleLines(puzzle).entries()) {
    const label = lineIndex === 0 ? "solution" : `alternates[${lineIndex - 1}]`;
    const at = lineIndex === 0 ? "" : `${label} `;
    let fen = puzzle.fen;
    for (const [index, uci] of line.entries()) {
      // Moves shared with an earlier line have been judged already.
      const path = line.slice(0, index + 1).join(" ");
      if (seen.has(path)) {
        fen = applyUci(fen, uci).fen;
        continue;
      }
      seen.add(path);
      const role = index % 2 === 0 ? "user" : "reply";
      const ranking = await rankMoves(fen, [uci]);
      const played = findMove(ranking, uci);
      const best = ranking.best;
      const ties = ranking.moves.filter(
        (move) => move !== played && equallyGood(best.score, move.score),
      );
      const node = {
        line: label,
        ply: index,
        role,
        sideToMove: sideName(ranking.turn),
        fen,
        played: brief(played),
        best: brief(best),
        equalAlternatives: ties.map(brief),
      };
      if (role === "user") {
        const accepted = (move) => Boolean(answerPuzzle(puzzle, line.slice(0, index), move.uci));
        const rejected = ties.filter((move) => !accepted(move));
        const alsoWinning = ranking.moves.filter(
          (move) =>
            move !== played && !ties.includes(move) && decisive(move.score) && decisive(best.score),
        );
        node.alsoWinning = alsoWinning.map(brief);
        if (index === 0 && lineIndex === 0 && !decisive(best.score)) {
          flag(
            "error",
            "NOT_WINNING",
            `the start position is not decisive for ${sideName(solver)}: best is ${best.san} ${fmt(best.score)}`,
            { pv: best.pv },
          );
        }
        if (equallyGood(best.score, played.score)) {
          if (rejected.length)
            flag(
              "error",
              "REQUIRED_ALTERNATIVES",
              `${at}move ${index + 1}: ${rejected.map((move) => `${move.san} (${fmt(move.score)})`).join(", ")} ${rejected.length === 1 ? "is" : "are"} as good as the best move ${best.san} (${fmt(best.score)}) but the UI does not accept ${rejected.length === 1 ? "it" : "them"}; add alternates`,
              { fen, alternatives: rejected.map(brief) },
            );
        } else if (lineIndex > 0 && decisive(played.score) && accepted(best)) {
          // A deliberately accepted second-best win: the best move is accepted too, so nobody is misled.
          flag(
            "info",
            "ALTERNATE_WEAKER",
            `${at}move ${index + 1} ${played.san} (${fmt(played.score)}) also wins but is weaker than ${best.san} (${fmt(best.score)})`,
            { fen, played: brief(played), best: brief(best) },
          );
        } else {
          const better = ranking.moves.filter(
            (move) => move !== played && equallyGood(best.score, move.score),
          );
          flag(
            "error",
            "SOLUTION_NOT_BEST",
            `${at}move ${index + 1} ${played.san} (${fmt(played.score)}) is not best: ${better.map((move) => `${move.san} ${fmt(move.score)}`).join(", ")} — ${best.pv}`,
            { fen, played: brief(played), best: better.map(brief) },
          );
        }
      } else {
        node.replyIsBestDefense = equallyGood(best.score, played.score);
        if (!node.replyIsBestDefense) {
          const afterBest = applyUci(fen, best.uci).fen;
          const followUp = await rankMoves(afterBest);
          node.afterBestDefense = { defense: brief(best), solverBest: brief(followUp.best) };
          const refuted = !decisive(followUp.best.score);
          flag(
            "error",
            refuted ? "REFUTED" : "REPLY_NOT_BEST_DEFENSE",
            `${at}reply ${index + 1} ${played.san} (${fmt(played.score)} for ${sideName(ranking.turn)}) is not the best defense: ${best.san} (${fmt(best.score)})${
              refuted
                ? ` refutes the puzzle — after it ${sideName(solver)}'s best is only ${followUp.best.san} ${fmt(followUp.best.score)}`
                : ` resists longer; ${sideName(solver)} still wins with ${followUp.best.san} ${fmt(followUp.best.score)} (${followUp.best.pv})`
            }`,
            {
              fen,
              scripted: brief(played),
              bestDefense: brief(best),
              solverAfterBestDefense: brief(followUp.best),
            },
          );
        }
        if (ties.length) node.otherEqualDefenses = ties.map(brief);
      }
      record.plies.push(node);
      fen = applyUci(fen, uci).fen;
    }
    const end = new Chess(fen);
    const final = { fen, status: end.status() };
    if (final.status !== "checkmate") {
      const ranking = await rankMoves(fen);
      const forSolver = end.turn === solver ? ranking.best.score : negate(ranking.best.score);
      final.evalForSolver = fmt(forSolver);
      final.pv = ranking.best.pv;
      if (!decisive(forSolver))
        flag(
          "error",
          "FINAL_NOT_WINNING",
          `after the full ${label} line ${sideName(solver)} is only ${fmt(forSolver)} (${ranking.best.pv})`,
          { fen },
        );
    }
    if (lineIndex === 0) record.final = final;
    else (record.alternateFinals ??= []).push({ line: label, ...final });
  }
  const start = record.plies[0];
  record.startEval = start?.best?.eval;
  record.engineLine = start?.best?.pv;
  return record;
}

// ── Lessons ───────────────────────────────────────────────────────────────

async function analyseLessonStep(chapter, lesson, step) {
  const file = "lessons";
  const item = `${chapter.id}/${lesson.id}/${step.id}`;
  const record = { item, kind: step.kind, fen: step.fen, prompt: step.prompt };
  const position = new Chess(step.fen);
  if (!position.legalMoves().length) return { ...record, status: position.status() };

  if (step.kind === "choice") {
    const ranking = await rankMoves(step.fen);
    record.positionEval = `${fmt(ranking.best.score)} for ${sideName(ranking.turn)} (${ranking.best.pv})`;
    record.whiteEval = fmt(whiteView(ranking.best.score, ranking.turn));
    // Options written as moves, or move sequences quoted in labels ("18.Bxb6 Bxc4+").
    record.options = [];
    for (const choice of step.choices ?? []) {
      // The first run of move-looking words in the label, e.g. "… poisoned: 18.Bxb6 Bxc4+ launches …".
      const words = (choice.label ?? "")
        .replace(/\d+\.(\.\.)?/g, " ")
        .split(/[\s,:;()]+/)
        .map((word) => word.replace(/[.!?]+$/, ""));
      const startAt = words.findIndex((word) => SAN_TOKEN_RE.test(word));
      const tokens = [];
      for (const word of startAt < 0 ? [] : words.slice(startAt)) {
        if (!SAN_TOKEN_RE.test(word)) break;
        tokens.push(word);
      }
      const board = position.clone();
      const line = [];
      for (const token of tokens) {
        const resolved = resolveSan(board, token.replace(/[.!?]+$/, ""), lib);
        if (!resolved.ok) break;
        line.push(resolved.uci);
        board.quickMove(resolved.move);
      }
      if (!line.length) continue;
      const end = await rankMoves(board.fen());
      const entry = {
        id: choice.id,
        verdict: choice.verdict,
        line: sanLine(step.fen, line),
        endEvalWhite: fmt(whiteView(end.best.score, end.turn)),
        continuation: end.best.pv,
      };
      record.options.push(entry);
      if (line.length === 1) {
        const first = await rankMoves(step.fen, [line[0]]);
        const move = findMove(first, line[0]);
        entry.eval = fmt(move.score);
        const isBest = equallyGood(first.best.score, move.score);
        if (choice.verdict === "best" && !isBest)
          issue(
            "error",
            file,
            item,
            "CHOICE_VERDICT",
            `option "${choice.id}" (${move.san}, ${fmt(move.score)}) is marked best but ${first.best.san} is ${fmt(first.best.score)}`,
          );
        if (choice.verdict !== "best" && isBest)
          issue(
            "error",
            file,
            item,
            "CHOICE_VERDICT",
            `option "${choice.id}" (${move.san}, ${fmt(move.score)}) is marked ${choice.verdict} but is as good as the best move`,
          );
      }
    }
    return record;
  }

  if (step.kind !== "move" || !step.expected?.length) return record;
  const plies = [];
  let fen = step.fen;
  const userMoves = step.sequence ? step.expected : [step.expected];
  for (let index = 0; index < userMoves.length; index += 1) {
    const sans = Array.isArray(userMoves[index]) ? userMoves[index] : [userMoves[index]];
    const board = new Chess(fen);
    const expected = sans
      .map((san) => resolveSan(board, san, lib))
      .filter((resolved) => resolved.ok);
    if (!expected.length) break;
    const ranking = await rankMoves(
      fen,
      expected.map((resolved) => resolved.uci),
    );
    const best = ranking.best;
    const found = expected.map((resolved) => findMove(ranking, resolved.uci));
    const ties = ranking.moves.filter(
      (move) => !found.includes(move) && equallyGood(best.score, move.score),
    );
    const node = {
      userMove: index + 1,
      fen,
      sideToMove: sideName(ranking.turn),
      expected: found.map(brief),
      best: brief(best),
      equalAlternatives: ties.map(brief),
    };
    // A position that is already won on material (e.g. a rook up) makes every
    // sensible move "decisive"; the engine cannot judge the teaching point there.
    const materialForMover = imbalance(board.board).score * (board.turn === "w" ? 1 : -1);
    const alreadyWinning = best.score.mate === undefined && materialForMover >= 3;
    // A long forced mate (e.g. a pawn that simply promotes) is a technical win, not a tactic.
    const technical = best.score.mate !== undefined && best.score.mate > settings.tacticalMate;
    const tactical = decisive(best.score) && !alreadyWinning && !technical;
    node.context = tactical
      ? "tactical"
      : alreadyWinning
        ? `already winning on material (+${materialForMover})`
        : technical
          ? `technical win (mate in ${best.score.mate})`
          : "balanced";
    for (const move of found) {
      if (equallyGood(best.score, move.score)) continue;
      const drop = best.value - move.value;
      if (decisive(best.score) && !decisive(move.score)) {
        issue(
          "error",
          file,
          item,
          "EXPECTED_NOT_WINNING",
          `expected ${move.san} (${fmt(move.score)}) throws away the win: ${best.san} is ${fmt(best.score)} (${best.pv})`,
          { fen },
        );
      } else if (tactical) {
        issue(
          "warning",
          file,
          item,
          "EXPECTED_SLOWER",
          `expected ${move.san} (${fmt(move.score)}) wins, but ${best.san} (${fmt(best.score)}) is stronger`,
          { fen },
        );
      } else if (alreadyWinning) {
        continue;
      } else if (drop > settings.badDropCp) {
        issue(
          "error",
          file,
          item,
          "EXPECTED_BAD",
          `expected ${move.san} (${fmt(move.score)}) is ${(drop / 100).toFixed(2)} pawns worse than ${best.san} (${fmt(best.score)})`,
          { fen },
        );
      } else {
        issue(
          "warning",
          file,
          item,
          "EXPECTED_INACCURATE",
          `expected ${move.san} (${fmt(move.score)}) is slightly worse than ${best.san} (${fmt(best.score)})`,
          { fen },
        );
      }
    }
    if (ties.length) {
      const listed =
        ties
          .slice(0, 10)
          .map((move) => `${move.san} (${fmt(move.score)})`)
          .join(", ") + (ties.length > 10 ? `, … ${ties.length - 10} more` : "");
      issue(
        tactical ? "error" : "info",
        file,
        item,
        tactical ? "REQUIRED_ALTERNATIVES" : "ALTERNATIVES_INFO",
        `${step.sequence ? `user move ${index + 1}: ` : ""}${listed} ${ties.length === 1 ? "is" : "are"} as good as the expected ${found.map((move) => `${move.san} (${fmt(move.score)})`).join("/")} but the UI rejects ${ties.length === 1 ? "it" : "them"}${tactical ? "" : ` (${node.context} position: the engine cannot decide the teaching point — accept the ones that fit the prompt, or make the prompt name the move)`}`,
        { fen, alternatives: ties.map(brief) },
      );
    }
    plies.push(node);
    if (!step.sequence) break;
    fen = applyUci(fen, found[0].uci).fen;
    if (index === userMoves.length - 1) break;
    const reply = step.replies?.[index];
    if (!reply) break;
    const replyResolved = resolveSan(new Chess(fen), reply, lib);
    if (!replyResolved.ok) break;
    const defense = await rankMoves(fen, [replyResolved.uci]);
    const played = findMove(defense, replyResolved.uci);
    const replyNode = {
      reply: index + 1,
      fen,
      played: brief(played),
      best: brief(defense.best),
      isBestDefense: equallyGood(defense.best.score, played.score),
    };
    if (!replyNode.isBestDefense) {
      const afterBest = applyUci(fen, defense.best.uci).fen;
      const followUp = await rankMoves(afterBest);
      const refuted = !decisive(followUp.best.score);
      replyNode.afterBestDefense = brief(followUp.best);
      issue(
        "error",
        file,
        item,
        refuted ? "REFUTED" : "REPLY_NOT_BEST_DEFENSE",
        `scripted reply ${played.san} (${fmt(played.score)}) is not the best defense: ${defense.best.san} (${fmt(defense.best.score)})${refuted ? ` refutes the idea — afterwards the best is only ${followUp.best.san} ${fmt(followUp.best.score)} (${followUp.best.pv})` : `; the attack still wins with ${followUp.best.san} ${fmt(followUp.best.score)}`}`,
        { fen, scripted: brief(played), bestDefense: brief(defense.best) },
      );
    }
    plies.push(replyNode);
    fen = applyUci(fen, replyResolved.uci).fen;
  }
  record.plies = plies;
  // Where the taught line ends: winning material only matters if it wins the game.
  if (step.sequence || plies.length) {
    const start = new Chess(step.fen);
    const user = start.turn;
    let endFen = step.fen;
    try {
      const line = step.sequence
        ? step.expected.flatMap((san, i) => [san, step.replies?.[i]]).filter(Boolean)
        : [step.expected[0]];
      const walker = new Chess(step.fen);
      for (const san of line) {
        const resolved = resolveSan(walker, san, lib);
        if (!resolved.ok) throw new Error(resolved.message);
        walker.quickMove(resolved.move);
      }
      endFen = walker.fen();
    } catch {
      endFen = null;
    }
    if (endFen) {
      const end = new Chess(endFen);
      const gain =
        (imbalance(end.board).score - imbalance(start.board).score) * (user === "w" ? 1 : -1);
      let forUser;
      if (end.legalMoves().length) {
        const final = await rankMoves(endFen);
        forUser = end.turn === user ? final.best.score : negate(final.best.score);
        record.lineEnd = {
          fen: endFen,
          evalForUser: fmt(forUser),
          pv: final.best.pv,
          materialGain: gain,
        };
      } else {
        record.lineEnd = { fen: endFen, status: end.status(), materialGain: gain };
      }
      if (gain >= 3 && forUser && !decisive(forUser)) {
        issue(
          "warning",
          file,
          item,
          "LINE_ENDS_DRAWN",
          `the step wins ${gain} points of material, but the resulting position is only ${fmt(forUser)} for ${sideName(user)}${end.isInsufficientMaterial() ? " (insufficient mating material)" : ""} — add material so the win is real, or don't claim it wins`,
          { fen: endFen },
        );
      }
    }
  }
  record.positionEval = plies[0]?.best
    ? `${plies[0].best.eval} for ${plies[0].sideToMove} (${plies[0].best.pv})`
    : undefined;
  return record;
}

// ── Vault ─────────────────────────────────────────────────────────────────

async function analyseGame(game) {
  const file = "vault";
  const parsed = parseMoveText(game.pgn, lib, START_FEN);
  if (parsed.failed) return { id: game.id, error: parsed.problems };
  const moves = parsed.moves.map((move) => move.move);
  const record = { id: game.id, moments: [] };
  for (const moment of game.moments) {
    if (moment.ply < 0 || moment.ply > moves.length) continue;
    const fen = replayPosition(moves, moment.ply).fen;
    const position = new Chess(fen);
    const material = imbalance(position.board);
    const entry = {
      ply: moment.ply,
      title: moment.title,
      fen,
      sideToMove: sideName(position.turn),
      material: `White ${material.score >= 0 ? "+" : ""}${material.score} (White extra: ${material.w.join("") || "-"}, Black extra: ${material.b.join("") || "-"})`,
    };
    record.moments.push(entry);
    if (!position.legalMoves().length) {
      entry.status = position.status();
      continue;
    }
    const item = `${game.id}/ply ${moment.ply} "${moment.title}"`;
    const played = parsed.moves[moment.ply];
    const optionMoves = (moment.quiz?.options ?? []).map((option) => ({
      option,
      resolved: resolveSan(position.clone(), option.san, lib),
    }));
    const needed = [
      ...(played ? [played.uci] : []),
      ...optionMoves.filter((entry) => entry.resolved.ok).map((entry) => entry.resolved.uci),
    ];
    const ranking = await rankMoves(fen, needed);
    entry.best = brief(ranking.best);
    entry.whiteEval = fmt(whiteView(ranking.best.score, ranking.turn));
    if (played) entry.gameMove = brief(findMove(ranking, played.uci));
    if (!moment.quiz) continue;

    const correctEntry = optionMoves.find((candidate) => candidate.option.correct);
    const correct = correctEntry?.resolved.ok ? findMove(ranking, correctEntry.resolved.uci) : null;
    entry.quiz = { options: [] };
    if (correct && !equallyGood(ranking.best.score, correct.score)) {
      issue(
        "warning",
        file,
        item,
        "GAME_MOVE_NOT_BEST",
        `the correct answer ${correct.san} (${fmt(correct.score)}) is not the engine's choice: ${ranking.best.san} ${fmt(ranking.best.score)} (${ranking.best.pv}). Fine for a historical quiz, but the explanation must not call it the only/forced win`,
        { fen },
      );
    }
    for (const { option, resolved } of optionMoves) {
      if (!resolved.ok) {
        entry.quiz.options.push({
          san: option.san,
          correct: option.correct,
          legal: false,
          problem: resolved.message,
        });
        continue;
      }
      const move = findMove(ranking, resolved.uci);
      entry.quiz.options.push({
        san: option.san,
        correct: option.correct,
        legal: true,
        eval: fmt(move.score),
        pv: move.pv,
      });
      if (
        !option.correct &&
        correct &&
        (equallyGood(correct.score, move.score) || move.value >= correct.value)
      ) {
        issue(
          "error",
          file,
          item,
          "UNFAIR_DISTRACTOR",
          `distractor ${move.san} (${fmt(move.score)}) is as good as the answer ${correct.san} (${fmt(correct.score)})`,
          { fen },
        );
      }
    }
    // Replacement distractors: natural-looking legal moves (checks, captures, the same piece) that are clearly worse.
    if (correct) {
      const optionUcis = new Set(
        optionMoves
          .filter((candidate) => candidate.resolved.ok)
          .map((candidate) => candidate.resolved.uci),
      );
      const legal = position.legalMoves().map((move) => ({ move, san: position.san(move) }));
      const natural = legal
        .filter(
          ({ move }) =>
            !optionUcis.has(
              `${lib.squareName(move.from)}${lib.squareName(move.to)}${move.promotion ?? ""}`,
            ),
        )
        .map((candidate) => ({
          ...candidate,
          uci: `${lib.squareName(candidate.move.from)}${lib.squareName(candidate.move.to)}${candidate.move.promotion ?? ""}`,
          weight:
            (/[+#]/.test(candidate.san) ? 4 : 0) +
            (candidate.move.flags.capture ? 3 : 0) +
            (candidate.move.piece.type === correctEntry.resolved.move.piece.type ? 1 : 0),
        }))
        .filter((candidate) => candidate.weight > 0)
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 12);
      if (natural.length) {
        const evals = await search(fen, {
          multipv: natural.length,
          searchmoves: natural.map((candidate) => candidate.uci),
        });
        const scored = evals.lines.map((line) => {
          const candidate = natural.find((item2) => item2.uci === line.pv[0]) ?? {
            san: line.pv[0],
            weight: 0,
          };
          return {
            san: candidate.san,
            uci: line.pv[0],
            eval: fmt(line.score),
            value: scoreValue(line.score),
            weight: candidate.weight,
            refutation: sanLine(fen, line.pv, 6),
          };
        });
        entry.quiz.replacementDistractors = scored
          .filter((candidate) => candidate.value <= correct.value - settings.distractorGapCp)
          .sort((a, b) => b.weight - a.weight || b.value - a.value)
          .slice(0, 5)
          .map(({ san, uci, eval: score, refutation }) => ({ san, uci, eval: score, refutation }));
      }
    }
  }
  return record;
}

// ── Openings ──────────────────────────────────────────────────────────────

async function evalCurve(item, label, sans, { kind }) {
  const file = "openings";
  const fens = [START_FEN];
  const played = [];
  const board = new Chess();
  for (const san of sans) {
    const resolved = resolveSan(board, san, lib);
    if (!resolved.ok) return { label, error: resolved.message };
    played.push(resolved.san);
    board.quickMove(resolved.move);
    fens.push(board.fen());
  }
  // Eval of every position on the line, as a number from White's point of view.
  const evals = await Promise.all(
    fens.map(async (fen) => {
      const chess = new Chess(fen);
      if (!chess.legalMoves().length) {
        const status = chess.status();
        const value = status === "checkmate" ? (chess.turn === "w" ? -100_000 : 100_000) : 0;
        return {
          value,
          label:
            status === "checkmate" ? `${chess.turn === "w" ? "Black" : "White"} has mated` : status,
        };
      }
      const result = await search(fen, { depth: settings.curveDepth, multipv: 1 });
      const line = result.lines[0];
      const white = whiteView(line.score, chess.turn);
      return { value: scoreValue(white), label: fmt(white), best: sanLine(fen, line.pv, 1) };
    }),
  );
  const final = new Chess(fens.at(-1));
  let finalEval;
  if (final.legalMoves().length) {
    const deep = await rankMoves(fens.at(-1));
    finalEval = {
      white: fmt(whiteView(deep.best.score, deep.turn)),
      pv: deep.best.pv,
      depth: settings.depth,
    };
  } else {
    finalEval = { status: final.status() };
  }
  const material = imbalance(final.board);
  const moves = played.map((san, index) => {
    const mover = index % 2 === 0 ? "w" : "b";
    const sign = mover === "w" ? 1 : -1;
    const loss = Math.max(
      -100_000,
      Math.min(100_000, sign * (evals[index].value - evals[index + 1].value)),
    );
    const number = `${Math.floor(index / 2) + 1}${mover === "w" ? "." : "..."}`;
    return {
      move: `${number}${san}`,
      whiteEvalAfter: evals[index + 1].label,
      lossForMover: Math.round(loss),
      engineBest: evals[index].best,
    };
  });
  const losers = moves.filter((move) => move.lossForMover >= settings.blunderCp);
  for (const move of losers) {
    if (kind === "trap") continue;
    issue(
      "warning",
      file,
      item,
      "LINE_MOVE_LOSES",
      `${label}: ${move.move} drops ${move.lossForMover >= 50_000 ? "a forced mate" : `${(move.lossForMover / 100).toFixed(2)} pawns`} by the engine (eval after: ${move.whiteEvalAfter}, White's view; engine preferred ${move.engineBest}) — check that the line/notes present it as a mistake`,
    );
  }
  return {
    label,
    final: finalEval,
    material: `White ${material.score >= 0 ? "+" : ""}${material.score} (White extra: ${material.w.join("") || "-"}, Black extra: ${material.b.join("") || "-"})`,
    swings: losers.map(
      (move) =>
        `${move.move} (${move.lossForMover >= 50_000 ? "allows/misses mate" : `−${(move.lossForMover / 100).toFixed(2)}`}, eval after ${move.whiteEvalAfter})`,
    ),
    moves,
  };
}

async function analyseOpening(opening) {
  const lines = [
    { id: "main", name: "Main line", moves: opening.mainline },
    ...opening.lines,
  ].filter((line) => wantId(opening.id, line.id));
  const record = { id: opening.id, lines: [], traps: [] };
  for (const line of lines) {
    record.lines.push({
      id: line.id,
      ...(await evalCurve(
        `${opening.id}/${line.id}`,
        `line "${line.name}"`,
        line.moves.map((move) => move.san),
        { kind: "line" },
      )),
    });
  }
  if (wantId(opening.id)) {
    for (const trap of opening.traps) {
      const parsed = parseMoveText(trap.line, lib, START_FEN);
      if (parsed.failed) {
        record.traps.push({ title: trap.title, error: parsed.problems });
        continue;
      }
      record.traps.push({
        title: trap.title,
        note: trap.note,
        ...(await evalCurve(
          `${opening.id}/trap "${trap.title}"`,
          `trap "${trap.title}"`,
          parsed.moves.map((move) => move.san),
          { kind: "trap" },
        )),
      });
    }
  }
  return record;
}

// ── Run ───────────────────────────────────────────────────────────────────

const started = performance.now();
log(
  `Starting ${settings.workers} × Stockfish (${settings.engine}), depth ${settings.depth}, multipv ${settings.multipv}…`,
);
await pool.start();
log(`Engine: ${pool.id}`);

const jobs = [];
const track = (label, promise) =>
  jobs.push(
    promise.then(
      (value) => {
        log(`  done ${label}`);
        return value;
      },
      (failure) => {
        issue("error", label.split(":")[0], label, "ANALYSIS_FAILED", failure.message);
        log(`  FAILED ${label}: ${failure.message}`);
        return null;
      },
    ),
  );

if (wantFile("puzzles")) {
  for (const puzzle of PUZZLES)
    if (wantId(puzzle.id))
      track(
        `puzzles:${puzzle.id}`,
        analysePuzzle(puzzle).then((record) => records.puzzles.push(record)),
      );
}
if (wantFile("lessons")) {
  for (const chapter of CHAPTERS) {
    for (const lesson of chapter.lessons) {
      for (const step of lesson.steps) {
        if (!wantId(chapter.id, lesson.id, step.id)) continue;
        track(
          `lessons:${lesson.id}/${step.id}`,
          analyseLessonStep(chapter, lesson, step).then((record) => records.lessons.push(record)),
        );
      }
    }
  }
}
if (wantFile("vault")) {
  for (const game of VAULT_GAMES)
    if (wantId(game.id))
      track(
        `vault:${game.id}`,
        analyseGame(game).then((record) => records.vault.push(record)),
      );
}
if (wantFile("openings")) {
  for (const opening of OPENINGS)
    if (wantId(opening.id, ...opening.lines.map((line) => line.id), "main"))
      track(
        `openings:${opening.id}`,
        analyseOpening(opening).then((record) => records.openings.push(record)),
      );
}

try {
  await Promise.all(jobs);
} finally {
  await pool.stop();
}

// Stable output order regardless of which engine finished first.
const order = (list, key, reference) =>
  list.sort((a, b) => reference.indexOf(a[key]) - reference.indexOf(b[key]));
order(
  records.puzzles,
  "id",
  PUZZLES.map((puzzle) => puzzle.id),
);
order(
  records.vault,
  "id",
  VAULT_GAMES.map((game) => game.id),
);
order(
  records.openings,
  "id",
  OPENINGS.map((opening) => opening.id),
);
const stepOrder = CHAPTERS.flatMap((chapter) =>
  chapter.lessons.flatMap((lesson) =>
    lesson.steps.map((step) => `${chapter.id}/${lesson.id}/${step.id}`),
  ),
);
order(records.lessons, "item", stepOrder);
const fileOrder = Object.values(CONTENT_FILES);
issues.sort((a, b) => fileOrder.indexOf(a.file) - fileOrder.indexOf(b.file));

const elapsedMs = Math.round(performance.now() - started);
const summary = { errors: 0, warnings: 0, info: 0, byFile: {} };
const bucket = { error: "errors", warning: "warnings", info: "info" };
for (const entry of issues) {
  summary[bucket[entry.severity]] += 1;
  summary.byFile[entry.file] ??= { errors: 0, warnings: 0, info: 0 };
  summary.byFile[entry.file][bucket[entry.severity]] += 1;
}
const report = {
  tool: "analyze-content",
  generatedAt: new Date().toISOString(),
  engine: pool.id,
  settings,
  filters: { file: options.file ?? null, id: options.id ?? null },
  elapsedMs,
  searches: pool.searches,
  analysed: {
    puzzles: records.puzzles.length,
    lessonSteps: records.lessons.length,
    vaultGames: records.vault.length,
    openings: records.openings.length,
  },
  summary,
  issues,
  records,
};
writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);

if (options.json) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} else {
  for (const fileName of new Set(issues.map((entry) => entry.file))) {
    console.log(`\n${fileName}`);
    for (const entry of issues.filter((candidate) => candidate.file === fileName)) {
      console.log(`  ${entry.severity.padEnd(7)} [${entry.code}] ${entry.item}: ${entry.message}`);
    }
  }
  console.log(
    `\nAnalysed ${Object.entries(report.analysed)
      .map(([key, value]) => `${value} ${key}`)
      .join(", ")} with ${pool.searches} searches in ${(elapsedMs / 1000).toFixed(1)} s.`,
  );
  console.log(
    `${summary.errors} error(s), ${summary.warnings} warning(s), ${summary.info} note(s). Full report: ${outPath}`,
  );
}
process.exit(0);

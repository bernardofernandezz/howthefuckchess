#!/usr/bin/env node
// Content validator: fast, deterministic, no engine. Run in CI.
//
//   pnpm --filter web check:content                      # human-readable, exit 1 on errors
//   pnpm --filter web check:content --json               # machine-readable report on stdout
//   pnpm --filter web check:content --out report.json    # also write the JSON report to a file
//   pnpm --filter web check:content --file vault --id opera   # one file / one item
//   pnpm --filter web check:content --strict             # warnings fail the run too
//
// Every chess check uses the app's own rules engine (src/lib/chess.ts) and the
// same matching rules as the UI (exact SAN for lessons/openings/vault, UCI for puzzles).
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  CONTENT_FILES,
  bareSans,
  checkKind,
  SAN_TOKEN_RE,
  fenProblems,
  isSquare,
  loadContent,
  matingMoves,
  parseArgs,
  parseMoveText,
  resolveSan,
  uiPgnTokens,
  resolveUci,
  sideName,
} from "./lib/content.mjs";

const USAGE = `Usage: node scripts/validate-content.mjs [--json] [--out <file>] [--file <${Object.keys(CONTENT_FILES).join("|")}>[,...]] [--id <item-id>[,...]] [--strict]`;

let options;
try {
  options = parseArgs(process.argv.slice(2), {
    booleans: ["json", "strict", "help"],
    multi: ["file", "id"],
  });
} catch (error) {
  console.error(`${error.message}\n${USAGE}`);
  process.exit(2);
}
if (options.help) {
  console.log(USAGE);
  process.exit(0);
}
for (const file of options.file ?? []) {
  if (!CONTENT_FILES[file]) {
    console.error(`Unknown --file "${file}".\n${USAGE}`);
    process.exit(2);
  }
}

const content = await loadContent();
const lib = content.chess;
const { Chess, START_FEN, normalizeSan } = lib;
const { SKILLS } = content.types;
const { CHAPTERS, ALL_LESSONS, nextLessonId, chapterById } = content.lessons;
const { PUZZLES, answerPuzzle, dailyPuzzle, puzzleById, puzzleLines } = content.puzzles;
const { OPENINGS } = content.openings;
const { VAULT_GAMES } = content.vault;
const { RESOURCES, EXCERPTS, STAGES, planFor, stageForLevel } = content.library;
const { replayPosition } = content.replay;

// Kept in sync with LearnerLevel / LearnerGoal in src/lib/progress.tsx (type-only there).
const LEARNER_LEVELS = ["curious", "rules", "stuck", "club"];
const LEARNER_GOALS = ["understand", "win", "create", "curiosity"];

const wantFile = (file) => !options.file?.length || options.file.includes(file);
const wantId = (...ids) => !options.id?.length || ids.some((id) => id && options.id.includes(id));
const filtered = Boolean(options.file?.length || options.id?.length);

const issues = [];
const checked = {};
const count = (key, by = 1) => {
  checked[key] = (checked[key] ?? 0) + by;
};
function issue(severity, file, item, message, details) {
  issues.push({
    severity,
    file: CONTENT_FILES[file] ?? file,
    item,
    message,
    ...(details ? { details } : {}),
  });
}
const error = (file, item, message, details) => issue("error", file, item, message, details);
const warning = (file, item, message, details) => issue("warning", file, item, message, details);

const loose = (san) => normalizeSan(san).replace(/[+#]/g, "");
const nonEmpty = (value) => typeof value === "string" && value.trim().length > 0;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function checkFen(file, item, fen, label = "fen") {
  const problems = fenProblems(fen, Chess);
  for (const problem of problems) error(file, item, `${label}: ${problem}`, { fen });
  return problems.length === 0;
}

function duplicates(values) {
  const seen = new Set();
  const dupes = new Set();
  for (const value of values) (seen.has(value) ? dupes : seen).add(value);
  return [...dupes];
}

/** Legal SANs (loose form) in each position, used to sanity-check move names quoted in prose. */
function legalSanSet(fens, { expandFirst = false } = {}) {
  const set = new Set();
  for (const [index, fen] of fens.entries()) {
    const chess = new Chess(fen);
    for (const san of bareSans(chess, lib)) set.add(loose(san));
    if (expandFirst && index === 0) {
      for (const move of chess.legalMoves()) {
        const next = chess.clone();
        next.quickMove(move);
        for (const san of bareSans(next, lib)) set.add(loose(san));
      }
    }
  }
  return set;
}

/** SAN-looking words in prose that cannot be a move. Pawn pushes ("e4") are skipped: they read as squares. */
function quotedMoves(text) {
  if (!nonEmpty(text)) return [];
  const words = text
    .replace(/\d+\.(\.\.)?/g, " ")
    .split(/[\s,;:()"“”]+/)
    .map((word) => word.replace(/[.!?]+$/, ""));
  return words.filter((word) => SAN_TOKEN_RE.test(word) && /[KQRBNx=]|O-O/.test(word));
}

function checkProse(file, item, fields, fens, extra = {}) {
  const set = legalSanSet(fens, extra);
  for (const [field, text] of Object.entries(fields)) {
    for (const word of quotedMoves(text)) {
      if (!set.has(loose(word))) {
        warning(
          file,
          item,
          `${field} mentions "${word}", which is not a legal move anywhere in this item's line — check the prose`,
          { text },
        );
      }
    }
  }
}

/**
 * Deterministic checks on tactical vocabulary in prose: a move called a
 * "discovered check" or "double check" must be one, and a move the text calls
 * impossible must actually be illegal. `fens` are the positions the text can
 * refer to; a move is classified in the first one where it is legal.
 */
function checkClaims(file, item, fields, fens, subject) {
  const positions = fens.map((fen) => new Chess(fen));
  const locate = (word) => {
    for (const chess of positions) {
      const resolved = resolveSan(chess, word, lib);
      if (resolved.ok || resolved.kind === "notation")
        return {
          chess,
          move:
            resolved.move ??
            chess.legalMoves().find((move) => chess.san(move) === resolved.canonical),
          san: resolved.san ?? resolved.canonical,
        };
    }
    return null;
  };
  for (const [field, text] of Object.entries(fields)) {
    if (!nonEmpty(text)) continue;
    for (const sentence of text.split(/(?<=[.!?])\s+/)) {
      const kindClaim = /double check/i.test(sentence)
        ? "double"
        : /discover(?:s|ed|ing)? (?:a )?check|discovered check/i.test(sentence)
          ? "discovered"
          : null;
      if (kindClaim) {
        const words = [
          ...new Set([...(subject ? [subject] : []), ...quotedMoves(sentence)]),
        ].filter((word) => /[+#]/.test(word) || word === subject);
        for (const word of words) {
          const found = locate(word);
          if (!found?.move) continue;
          const kind = checkKind(found.chess, found.move);
          if (kind && kind !== kindClaim && !(kindClaim === "discovered" && kind === "double")) {
            warning(
              file,
              item,
              `${field} calls ${found.san} a ${kindClaim} check, but it is a ${kind} check (${kind === "direct" ? "the moved piece itself gives check" : "another piece gives check"})`,
              { sentence },
            );
          }
        }
      }
      if (
        subject &&
        /(does not exist|doesn't exist|cannot reach|can't reach|not near|not in range|is not legal|isn't legal|impossible)/i.test(
          sentence,
        )
      ) {
        const found = locate(subject);
        if (found?.move)
          warning(
            file,
            item,
            `${field} says ${subject} is impossible ("${sentence.trim()}"), but ${found.san} is legal here`,
          );
      }
    }
  }
}

// ── Lessons ───────────────────────────────────────────────────────────────

function checkLessons() {
  const file = "lessons";
  const chapterIds = CHAPTERS.map((chapter) => chapter.id);
  for (const dupe of duplicates(chapterIds)) error(file, `chapter:${dupe}`, "duplicate chapter id");
  const lessonIds = ALL_LESSONS.map((lesson) => lesson.id);
  for (const dupe of duplicates(lessonIds))
    error(
      file,
      `lesson:${dupe}`,
      "duplicate lesson id across chapters (lessonById returns the first)",
    );
  const stepIds = ALL_LESSONS.flatMap((lesson) => lesson.steps.map((step) => step.id));
  for (const dupe of duplicates(stepIds)) {
    const owners = ALL_LESSONS.filter((lesson) =>
      lesson.steps.some((step) => step.id === dupe),
    ).map((lesson) => lesson.id);
    if (owners.length > 1)
      warning(
        file,
        `step:${dupe}`,
        `step id is reused in lessons ${owners.join(", ")}; make step ids globally unique`,
      );
  }

  CHAPTERS.forEach((chapter, chapterIndex) => {
    const chapterItem = `chapter:${chapter.id}`;
    if (wantId(chapter.id)) {
      count("chapters");
      if (chapter.number !== String(chapterIndex + 1).padStart(2, "0"))
        error(
          file,
          chapterItem,
          `chapter number "${chapter.number}" should be "${String(chapterIndex + 1).padStart(2, "0")}" (order in CHAPTERS)`,
        );
      for (const key of ["title", "tagline", "description"])
        if (!nonEmpty(chapter[key])) error(file, chapterItem, `${key} is empty`);
      if (!HEX_COLOR.test(chapter.accent ?? ""))
        error(file, chapterItem, `accent "${chapter.accent}" is not a #rrggbb colour`);
      if (!chapter.lessons?.length) error(file, chapterItem, "chapter has no lessons");
    }
    for (const lesson of chapter.lessons) {
      if (!wantId(chapter.id, lesson.id, ...lesson.steps.map((step) => step.id))) continue;
      checkLesson(chapter, lesson);
    }
  });
}

function checkLesson(chapter, lesson) {
  const file = "lessons";
  const lessonItem = `${chapter.id}/${lesson.id}`;
  count("lessons");
  if (lesson.chapterId !== chapter.id)
    error(
      file,
      lessonItem,
      `chapterId "${lesson.chapterId}" does not match its chapter "${chapter.id}"`,
    );
  for (const key of ["title", "subtitle", "description"])
    if (!nonEmpty(lesson[key])) error(file, lessonItem, `${key} is empty`);
  if (!Number.isInteger(lesson.minutes) || lesson.minutes < 1 || lesson.minutes > 60)
    error(file, lessonItem, `minutes ${lesson.minutes} is not a sane integer`);
  if (!Number.isInteger(lesson.xp) || lesson.xp < 1 || lesson.xp > 1000)
    error(file, lessonItem, `xp ${lesson.xp} is not a sane integer`);
  if (!SKILLS.includes(lesson.skill))
    error(file, lessonItem, `skill "${lesson.skill}" is not one of ${SKILLS.join(", ")}`);
  if (!lesson.steps?.length) {
    error(file, lessonItem, "lesson has no steps");
    return;
  }
  for (const dupe of duplicates(lesson.steps.map((step) => step.id)))
    error(file, `${lessonItem}/${dupe}`, "duplicate step id inside the lesson");
  lesson.steps.forEach((step, index) => {
    if (!wantId(chapter.id, lesson.id, step.id)) return;
    checkStep(`${lessonItem}/${step.id}`, step, index);
  });
}

function checkStep(item, step, index) {
  const file = "lessons";
  count("lessonSteps");
  if (!nonEmpty(step.id)) error(file, item, `step #${index + 1} has no id`);
  for (const key of ["kicker", "prompt"])
    if (!nonEmpty(step[key])) error(file, item, `${key} is empty`);
  if (!["move", "choice", "concept"].includes(step.kind))
    error(file, item, `unknown kind "${step.kind}"`);
  if (step.orientation !== undefined && step.orientation !== "w" && step.orientation !== "b")
    error(file, item, `orientation "${step.orientation}" must be "w" or "b"`);
  for (const arrow of step.arrows ?? []) {
    if (!isSquare(arrow.from) || !isSquare(arrow.to))
      error(file, item, `arrow ${JSON.stringify(arrow)} references an invalid square`);
    if (arrow.tone !== undefined && !["signal", "coral", "amber"].includes(arrow.tone))
      error(file, item, `arrow tone "${arrow.tone}" is not signal|coral|amber`);
  }
  for (const square of step.highlights ?? [])
    if (!isSquare(square)) error(file, item, `highlight "${square}" is not a square`);
  if (!checkFen(file, item, step.fen)) return;
  const position = new Chess(step.fen);

  if (step.kind === "concept") {
    error(
      file,
      item,
      "concept steps cannot be completed: the lesson player only resolves move and choice steps, so Continue never appears",
    );
    return;
  }

  if (step.kind === "choice") {
    if (step.expected?.length || step.replies?.length || step.sequence)
      warning(file, item, "choice step defines expected/replies/sequence, which the UI ignores");
    const choices = step.choices ?? [];
    if (choices.length < 2)
      error(file, item, `choice step needs at least 2 options, has ${choices.length}`);
    for (const dupe of duplicates(choices.map((choice) => choice.id)))
      error(file, item, `duplicate option id "${dupe}"`);
    const best = choices.filter((choice) => choice.verdict === "best");
    if (best.length !== 1)
      error(file, item, `choice step must have exactly one "best" option, has ${best.length}`);
    for (const choice of choices) {
      if (!["best", "ok", "bad"].includes(choice.verdict))
        error(file, item, `option "${choice.id}" has unknown verdict "${choice.verdict}"`);
      if (!nonEmpty(choice.label)) error(file, item, `option "${choice.id}" has no label`);
      if (!nonEmpty(choice.why))
        error(
          file,
          item,
          `option "${choice.id}" has no why (it is the feedback shown when picked)`,
        );
      const label = choice.label?.trim().replace(/^\d+\.(\.\.)?\s*/, "");
      if (label && SAN_TOKEN_RE.test(label)) {
        const resolved = resolveSan(position.clone(), label, lib);
        if (!resolved.ok)
          error(file, item, `option "${choice.id}" label is a move but ${resolved.message}`);
      }
    }
    if (!nonEmpty(step.why)) warning(file, item, "why is empty (shown after the correct answer)");
    checkProse(
      file,
      item,
      Object.fromEntries(
        [
          "prompt",
          "body",
          "why",
          ...choices.flatMap((choice, i) => [`choices[${i}].label`, `choices[${i}].why`]),
        ].map((key) => {
          const match = /^choices\[(\d+)\]\.(\w+)$/.exec(key);
          return [key, match ? choices[Number(match[1])]?.[match[2]] : step[key]];
        }),
      ),
      [step.fen],
      { expandFirst: true },
    );
    return;
  }

  // Move steps.
  if (!position.legalMoves().length) {
    error(file, item, `move step starts in a finished position (${position.status()})`);
    return;
  }
  const mover = position.turn;
  if ((step.orientation ?? "w") !== mover) {
    error(
      file,
      item,
      `${sideName(mover)} is to move but the board is oriented for ${sideName(step.orientation ?? "w")} and the UI says "You are ${sideName(step.orientation ?? "w")}" — set orientation: "${mover}"`,
    );
  }
  const expected = step.expected ?? [];
  if (!expected.length) {
    error(file, item, "move step has no expected moves");
    return;
  }
  if (!nonEmpty(step.why)) warning(file, item, "why is empty (shown after the correct move)");
  if (!nonEmpty(step.hint))
    warning(file, item, 'hint is empty (the "I\'m stuck" button is hidden)');
  const lineFens = [step.fen];

  if (step.sequence) {
    const replies = step.replies ?? [];
    if (expected.length < 2)
      warning(file, item, "sequence step with a single expected move; drop sequence: true");
    if (replies.length !== expected.length - 1) {
      error(
        file,
        item,
        `sequence has ${expected.length} user moves, so it needs exactly ${expected.length - 1} replies (has ${replies.length})`,
      );
    }
    const board = position.clone();
    for (let i = 0; i < expected.length; i += 1) {
      const resolved = resolveSan(board, expected[i], lib);
      if (!resolved.ok) {
        error(file, item, `expected[${i}]: ${resolved.message}`, { fen: board.fen() });
        return;
      }
      board.quickMove(resolved.move);
      lineFens.push(board.fen());
      if (i === expected.length - 1) break;
      if (board.isGameOver()) {
        error(
          file,
          item,
          `after expected[${i}] ${resolved.san} the game is over (${board.status()}) but the sequence continues`,
        );
        return;
      }
      const reply = replies[i];
      if (reply === undefined) return;
      const replyResolved = resolveSan(board, reply, lib);
      if (!replyResolved.ok) {
        error(
          file,
          item,
          `replies[${i}] (after ${resolved.san}): ${replyResolved.message} — the UI silently skips an unplayable reply and the user is left moving the wrong colour`,
          { fen: board.fen() },
        );
        return;
      }
      board.quickMove(replyResolved.move);
      lineFens.push(board.fen());
    }
    checkMateAlternatives(item, step.fen, expected[0], "expected[0]");
  } else {
    if (step.replies?.length) warning(file, item, "replies are ignored unless sequence: true");
    for (const dupe of duplicates(expected.map(normalizeSan)))
      error(file, item, `expected lists "${dupe}" twice`);
    for (const [i, san] of expected.entries()) {
      const resolved = resolveSan(position.clone(), san, lib);
      if (!resolved.ok) error(file, item, `expected[${i}]: ${resolved.message}`);
      else {
        const after = position.clone();
        after.quickMove(resolved.move);
        lineFens.push(after.fen());
      }
    }
    const mates = matingMoves(position);
    if (mates.length && expected.some((san) => san.endsWith("#"))) {
      const missing = mates.filter(
        (mate) => !expected.some((san) => normalizeSan(san) === normalizeSan(mate)),
      );
      if (missing.length)
        error(
          file,
          item,
          `other mates in one are rejected by the UI: add ${missing.map((san) => `"${san}"`).join(", ")} to expected (or change the position)`,
          { mates },
        );
    } else if (mates.length) {
      error(
        file,
        item,
        `the position has mate in one (${mates.join(", ")}) but expected is ${JSON.stringify(expected)}`,
      );
    }
  }
  const claimsMate = /mate in one|mate-in-one/i.test(`${step.prompt} ${step.body ?? ""}`);
  if (claimsMate && !expected.some((san) => san.endsWith("#")))
    error(file, item, "prompt promises mate in one but no expected move is mate");
  checkProse(
    file,
    item,
    {
      prompt: step.prompt,
      body: step.body,
      hint: step.hint,
      why: step.why,
      wrong: step.wrong,
      success: step.success,
    },
    lineFens,
  );
  checkClaims(
    file,
    item,
    { prompt: step.prompt, body: step.body, hint: step.hint, why: step.why },
    lineFens,
  );
}

function checkMateAlternatives(item, fen, firstSan, label) {
  const chess = new Chess(fen);
  const mates = matingMoves(chess);
  if (!mates.length) return;
  if (!firstSan.endsWith("#"))
    error(
      "lessons",
      item,
      `${label} is ${firstSan} but the position has mate in one (${mates.join(", ")})`,
    );
}

// ── Puzzles ───────────────────────────────────────────────────────────────

function checkPuzzles() {
  const file = "puzzles";
  if (!PUZZLES.length) error(file, "PUZZLES", "no puzzles");
  for (const dupe of duplicates(PUZZLES.map((puzzle) => puzzle.id)))
    error(file, `puzzle:${dupe}`, "duplicate puzzle id");
  for (const puzzle of PUZZLES) {
    if (!wantId(puzzle.id)) continue;
    checkPuzzle(puzzle);
  }
}

function checkPuzzle(puzzle) {
  const file = "puzzles";
  const item = puzzle.id;
  count("puzzles");
  for (const key of ["id", "title", "theme", "brief", "hint", "why"])
    if (!nonEmpty(puzzle[key])) error(file, item, `${key} is empty`);
  if (!Number.isInteger(puzzle.rating) || puzzle.rating < 400 || puzzle.rating > 3000)
    error(file, item, `rating ${puzzle.rating} is outside 400–3000`);
  if (!checkFen(file, item, puzzle.fen)) return;
  const board = new Chess(puzzle.fen);
  if (!board.legalMoves().length) {
    error(file, item, `puzzle starts in a finished position (${board.status()})`);
    return;
  }
  const user = board.turn;
  if ((puzzle.orientation ?? "w") !== user)
    error(
      file,
      item,
      `${sideName(user)} is to move but the board is shown from ${sideName(puzzle.orientation ?? "w")}'s side — set orientation: "${user}"`,
    );
  const solution = puzzle.solution ?? [];
  if (!solution.length) {
    error(file, item, "solution is empty");
    return;
  }
  const fens = [puzzle.fen];
  const main = walkPuzzleLine(item, puzzle, solution, "solution", fens);
  if (!main) return;
  for (const [index, line] of (puzzle.alternates ?? []).entries()) {
    const label = `alternates[${index}]`;
    count("puzzleAlternates");
    const end = walkPuzzleLine(item, puzzle, line, label, fens);
    if (end && /mate|mating/i.test(puzzle.theme) && end.status !== "checkmate")
      error(file, item, `theme "${puzzle.theme}" promises mate but ${label} ends in ${end.status}`);
    checkAlternate(item, puzzle, index, label);
  }
  const { sans, status: final } = main;
  const userMoves = Math.ceil(solution.length / 2);
  const mateTheme = /mate|mating/i.test(puzzle.theme);
  if (mateTheme && final !== "checkmate")
    error(file, item, `theme "${puzzle.theme}" promises mate but the final position is ${final}`);
  const mateIn = /mate in (one|two|three|\d+)/i.exec(puzzle.theme);
  if (mateIn) {
    const n = { one: 1, two: 2, three: 3 }[mateIn[1].toLowerCase()] ?? Number(mateIn[1]);
    if (n !== userMoves)
      error(file, item, `theme says mate in ${n} but the solution has ${userMoves} solver move(s)`);
  }
  const first = loose(sans[0]);
  if (!quotedMoves(puzzle.why).some((word) => loose(word) === first) && !puzzle.why.includes(first))
    warning(file, item, `why never names the first move (${sans[0]})`);
  checkProse(
    file,
    item,
    { brief: puzzle.brief, hint: puzzle.hint, why: puzzle.why, title: puzzle.title },
    fens,
  );
  checkClaims(file, item, { brief: puzzle.brief, hint: puzzle.hint, why: puzzle.why }, fens);
  return { sans, final };
}

/** Play one accepted line with the UI's rules; returns its SANs and final status, or null when it breaks. */
function walkPuzzleLine(item, puzzle, line, label, fens) {
  const file = "puzzles";
  if (!line.length) {
    error(file, item, `${label} is empty`);
    return null;
  }
  if (line.length % 2 === 0)
    warning(
      file,
      item,
      `${label} ends with an opponent reply; puzzles should end on the solver's move`,
    );
  const board = new Chess(puzzle.fen);
  const sans = [];
  for (const [i, uci] of line.entries()) {
    const role = i % 2 === 0 ? "user" : "reply";
    const resolved = resolveUci(board, uci, lib);
    if (!resolved.ok) {
      error(file, item, `${label}[${i}] (${role}): ${resolved.message}`, { fen: board.fen() });
      return null;
    }
    // The UI compares full UCI strings, so a promotion without its letter can never be matched.
    if (resolved.promotionUnspecified)
      error(
        file,
        item,
        `${label}[${i}] ${uci} is a promotion without a piece letter; write ${uci}q (or the intended piece)`,
      );
    if (role === "user") {
      const mates = matingMoves(board);
      const rejected = mates.filter(
        (san) => !answerPuzzle(puzzle, line.slice(0, i), resolveSan(board, san, lib).uci),
      );
      if (resolved.san.endsWith("#")) {
        if (rejected.length)
          error(
            file,
            item,
            `${label}[${i}] ${resolved.san} mates, but so do ${rejected.join(", ")}, which the UI marks wrong — add them to alternates or change the position`,
            { mates },
          );
      } else if (mates.length) {
        error(
          file,
          item,
          `${label}[${i}] is ${resolved.san} but mate in one is available (${mates.join(", ")})`,
        );
      }
    }
    board.quickMove(resolved.move);
    sans.push(resolved.san);
    fens.push(board.fen());
    if (board.isGameOver() && i < line.length - 1) {
      error(
        file,
        item,
        `the game is over after ${label}[${i}] ${resolved.san} (${board.status()}) but the line continues`,
      );
      return null;
    }
  }
  if (board.status() === "stalemate") error(file, item, `${label} ends in stalemate`);
  return { sans, status: board.status() };
}

/** An alternate must leave the earlier lines on a solver move, so the UI always knows which reply to play. */
function checkAlternate(item, puzzle, index, label) {
  const lines = puzzleLines(puzzle);
  const line = lines[index + 1];
  for (const [i, other] of lines.slice(0, index + 1).entries()) {
    const name = i === 0 ? "solution" : `alternates[${i - 1}]`;
    const split = line.findIndex((move, ply) => other[ply] !== move);
    if (split < 0 || split >= other.length)
      error(
        "puzzles",
        item,
        `${label} repeats or extends ${name}; the UI stops at the end of the shorter line`,
      );
    else if (split % 2 === 1)
      error(
        "puzzles",
        item,
        `${label} and ${name} disagree on the opponent's reply at index ${split}; the UI only plays the first one`,
      );
  }
}

// ── Openings ──────────────────────────────────────────────────────────────

function checkOpenings() {
  const file = "openings";
  for (const dupe of duplicates(OPENINGS.map((opening) => opening.id)))
    error(file, `opening:${dupe}`, "duplicate opening id");
  for (const opening of OPENINGS) {
    if (!wantId(opening.id, ...opening.lines.map((line) => line.id))) continue;
    count("openings");
    const item = opening.id;
    for (const key of ["name", "tagline", "description", "idea"])
      if (!nonEmpty(opening[key])) error(file, item, `${key} is empty`);
    if (!/^[A-E]\d\d(?:[–-][A-E]\d\d)?$/.test(opening.eco ?? ""))
      error(file, item, `ECO "${opening.eco}" is not a code like C50 or a range like C50–C54`);
    else {
      const [from, to] = opening.eco.split(/[–-]/);
      if (to && to <= from) error(file, item, `ECO range "${opening.eco}" is not ascending`);
    }
    if (!["white", "black"].includes(opening.color))
      error(file, item, `color "${opening.color}" must be white or black`);
    if (!Array.isArray(opening.alternatives)) error(file, item, "alternatives must be an array");
    else
      for (const alternative of opening.alternatives)
        if (!nonEmpty(alternative)) error(file, item, "empty alternative name");
    checkOpeningLine(`${item}/main`, opening.mainline);
    for (const dupe of duplicates(opening.lines.map((line) => line.id)))
      error(file, `${item}/${dupe}`, "duplicate line id");
    for (const line of opening.lines) {
      if (line.id === "main")
        error(
          file,
          `${item}/${line.id}`,
          'line id "main" is reserved for the mainline in the openings page',
        );
      for (const key of ["name", "description"])
        if (!nonEmpty(line[key])) error(file, `${item}/${line.id}`, `${key} is empty`);
      checkOpeningLine(`${item}/${line.id}`, line.moves);
    }
    for (const dupe of duplicates(opening.traps.map((trap) => trap.title)))
      error(file, item, `duplicate trap title "${dupe}" (used as a React key)`);
    opening.traps.forEach((trap, index) => {
      count("openingTraps");
      const trapItem = `${item}/trap[${index}] "${trap.title}"`;
      if (!nonEmpty(trap.note)) error(file, trapItem, "note is empty");
      const parsed = parseMoveText(trap.line, lib, START_FEN);
      for (const problem of parsed.problems) error(file, trapItem, `line: ${problem}`);
      if (parsed.failed) return;
      const last = parsed.moves.at(-1);
      if (last?.written.endsWith("#") && parsed.chess.status() !== "checkmate")
        error(file, trapItem, `line ends with "${last.written}" but the position is not checkmate`);
      checkProse(file, trapItem, { note: trap.note, title: trap.title }, [
        START_FEN,
        ...parsed.moves.map((move) => move.fenAfter),
      ]);
    });
  }
}

function checkOpeningLine(item, moves) {
  const file = "openings";
  count("openingLines");
  if (!moves?.length) {
    error(file, item, "line has no moves");
    return;
  }
  const board = new Chess();
  for (const [index, move] of moves.entries()) {
    if (!nonEmpty(move.note)) warning(file, item, `move ${index + 1} (${move.san}) has no note`);
    const resolved = resolveSan(board, move.san, lib);
    if (!resolved.ok) {
      error(
        file,
        item,
        `move ${index + 1} (${Math.floor(index / 2) + 1}${index % 2 ? "..." : "."}${move.san}): ${resolved.message} — the openings board stops replaying here`,
      );
      return;
    }
    board.quickMove(resolved.move);
  }
}

// ── Vault ─────────────────────────────────────────────────────────────────

function checkVault() {
  const file = "vault";
  if (!VAULT_GAMES.length) error(file, "VAULT_GAMES", "no games");
  for (const dupe of duplicates(VAULT_GAMES.map((game) => game.id)))
    error(file, `game:${dupe}`, "duplicate game id");
  for (const game of VAULT_GAMES) {
    if (!wantId(game.id)) continue;
    checkGame(game);
  }
}

const RESULTS = { "1-0": "w", "0-1": "b", "1/2-1/2": "draw", "½-½": "draw" };

function checkGame(game) {
  const file = "vault";
  const item = game.id;
  count("vaultGames");
  for (const key of ["title", "players", "year", "event", "blurb", "result"])
    if (!nonEmpty(game[key])) error(file, item, `${key} is empty`);
  if (!["starter", "classic", "deep"].includes(game.difficulty))
    error(file, item, `difficulty "${game.difficulty}" is not starter|classic|deep`);
  if (!HEX_COLOR.test(game.accent ?? ""))
    error(file, item, `accent "${game.accent}" is not a #rrggbb colour`);
  if (!/^\d{4}$/.test(game.year ?? ""))
    warning(file, item, `year "${game.year}" is not a 4-digit year`);
  const result = RESULTS[(game.result ?? "").replace(/–/g, "-")];
  if (!result) error(file, item, `result "${game.result}" is not 1–0, 0–1 or ½–½`);

  const parsed = parseMoveText(game.pgn, lib, START_FEN);
  for (const problem of parsed.problems) error(file, item, `pgn: ${problem}`);
  if (parsed.failed) return;
  // The UI's parsePgn() tokenises differently (it strips "N." anywhere); make sure it
  // sees exactly the tokens the strict parser accepted, each of which is exact SAN.
  const uiTokens = uiPgnTokens(game.pgn);
  const strictTokens = parsed.moves.map((move) => move.written);
  if (uiTokens.join(" ") !== strictTokens.join(" ")) {
    error(
      file,
      item,
      "pgn: src/lib/chess.ts parsePgn() would read different tokens than the strict parser",
      { uiTokens, strictTokens },
    );
    return;
  }
  // Moment positions come from the UI's own replay code.
  const uiMoves = parsed.moves.map((move) => move.move);
  const moves = parsed.moves;
  const final = parsed.chess.status();
  if (final === "checkmate") {
    const winner = parsed.chess.turn === "w" ? "b" : "w";
    if (result && result !== winner)
      error(
        file,
        item,
        `the game ends in mate by ${sideName(winner)} but result is "${game.result}"`,
      );
  } else if (final === "stalemate" || final === "insufficient") {
    if (result && result !== "draw")
      error(file, item, `the game ends in ${final} but result is "${game.result}"`);
  } else if (result === "draw") {
    warning(
      file,
      item,
      "result is a draw but the final position is not a dead draw (agreement/repetition is fine; confirm)",
    );
  }

  const numberedRefs = (text) => [
    ...(text ?? "").matchAll(
      /(\d+)\.(\.\.)?\s?((?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8](?:=[QRBN])?)[+#]?)/g,
    ),
  ];
  const checkRefs = (where, text) => {
    for (const match of numberedRefs(text)) {
      const ply = (Number(match[1]) - 1) * 2 + (match[2] ? 2 : 1);
      const played = moves[ply - 1];
      if (!played)
        warning(file, item, `${where} mentions ${match[0]} but the game has no ply ${ply}`);
      else if (loose(played.san) !== loose(match[3]))
        warning(
          file,
          item,
          `${where} mentions ${match[0]}, but the game's ${match[1]}${match[2] ? "..." : "."} move is ${played.san}`,
          { text },
        );
      else if (
        played.san !== normalizeSan(match[3]).replace(/[!?]+/g, "") &&
        /[+#]/.test(played.san + match[3])
      )
        warning(file, item, `${where} writes ${match[0]} but the move is ${played.san}`);
    }
  };
  checkRefs("blurb", game.blurb);

  const titles = game.moments.map((moment) => moment.title);
  for (const dupe of duplicates(titles))
    error(file, item, `duplicate moment title "${dupe}" (titles are the progress/answer keys)`);
  let previous = -1;
  for (const moment of game.moments) {
    count("vaultMoments");
    const momentItem = `${item}/ply ${moment.ply} "${moment.title}"`;
    if (!Number.isInteger(moment.ply) || moment.ply < 0 || moment.ply > moves.length) {
      error(file, momentItem, `ply ${moment.ply} is outside 0–${moves.length}`);
      continue;
    }
    if (moment.ply <= previous) warning(file, momentItem, "moments are not in ascending ply order");
    previous = moment.ply;
    if (!nonEmpty(moment.note)) error(file, momentItem, "note is empty");
    const fen = replayPosition(uiMoves, moment.ply).fen;
    const position = new Chess(fen);
    const toMove = position.turn;
    const window = moves
      .slice(Math.max(0, moment.ply - 4), moment.ply + 6)
      .map((move) => move.fenBefore);
    checkRefs(`moment "${moment.title}" note`, moment.note);
    checkClaims(file, momentItem, { note: moment.note }, [
      fen,
      ...moves.slice(moment.ply, moment.ply + 4).map((move) => move.fenBefore),
      ...window,
    ]);
    checkProse(file, momentItem, { note: moment.note }, [fen, ...window]);
    if (!moment.quiz) continue;
    count("vaultQuizzes");
    const quiz = moment.quiz;
    if (moment.ply >= moves.length) {
      error(file, momentItem, "quiz at the final position: there is no game move to guess");
      continue;
    }
    const played = moves[moment.ply];
    if (!nonEmpty(quiz.prompt)) error(file, momentItem, "quiz prompt is empty");
    const promptSide = /\b(White|Black) to move\b/.exec(quiz.prompt ?? "");
    if (promptSide && promptSide[1] !== sideName(toMove))
      error(
        file,
        momentItem,
        `prompt says "${promptSide[0]}" but ${sideName(toMove)} is to move at ply ${moment.ply}`,
      );
    checkRefs(`moment "${moment.title}" quiz prompt`, quiz.prompt);
    const options = quiz.options ?? [];
    if (options.length < 2)
      error(file, momentItem, `quiz needs at least 2 options, has ${options.length}`);
    for (const dupe of duplicates(options.map((option) => normalizeSan(option.san))))
      error(file, momentItem, `duplicate option "${dupe}" (also a React key)`);
    const correct = options.filter((option) => option.correct);
    if (correct.length !== 1)
      error(file, momentItem, `quiz must have exactly one correct option, has ${correct.length}`);
    for (const option of options) {
      if (!nonEmpty(option.why)) error(file, momentItem, `option ${option.san} has no why`);
      const resolved = resolveSan(position.clone(), option.san, lib);
      if (!resolved.ok) {
        error(
          file,
          momentItem,
          `option "${option.san}" (${option.correct ? "correct" : "distractor"}): ${resolved.message}`,
          { fen, sideToMove: sideName(toMove) },
        );
      }
      checkRefs(`moment "${moment.title}" option ${option.san} why`, option.why);
      checkClaims(
        file,
        momentItem,
        { [`option ${option.san} why`]: option.why },
        [fen],
        option.san,
      );
      checkProse(file, `${momentItem} option ${option.san}`, { why: option.why }, [fen, ...window]);
    }
    if (correct.length === 1 && loose(correct[0].san) !== loose(played.san)) {
      error(
        file,
        momentItem,
        `correct option is ${correct[0].san} but the move played at this point (${Math.floor(moment.ply / 2) + 1}${toMove === "w" ? "." : "..."}) was ${played.san}`,
      );
    } else if (correct.length === 1 && normalizeSan(correct[0].san) !== normalizeSan(played.san)) {
      error(
        file,
        momentItem,
        `correct option "${correct[0].san}" must be written "${played.san}": the vault page replays it with exact SAN and otherwise does not advance the board`,
      );
    }
  }
}

// ── Library ───────────────────────────────────────────────────────────────

function checkLibrary() {
  const file = "library";
  const resourceIds = new Set(RESOURCES.map((resource) => resource.id));
  for (const dupe of duplicates(RESOURCES.map((resource) => resource.id)))
    error(file, `resource:${dupe}`, "duplicate resource id");
  for (const resource of RESOURCES) {
    if (!wantId(resource.id)) continue;
    count("resources");
    const item = `resource:${resource.id}`;
    for (const key of ["title", "author", "why", "url"])
      if (!nonEmpty(resource[key])) error(file, item, `${key} is empty`);
    if (!["book", "web", "video", "tool"].includes(resource.kind))
      error(file, item, `kind "${resource.kind}" is invalid`);
    if (!["beginner", "improver", "advanced"].includes(resource.level))
      error(file, item, `level "${resource.level}" is invalid`);
    if (!resource.topics?.length) error(file, item, "no topics");
    for (const topic of resource.topics ?? [])
      if (!SKILLS.includes(topic)) error(file, item, `topic "${topic}" is not a skill`);
    try {
      const url = new URL(resource.url);
      if (url.protocol !== "https:") error(file, item, `url is not https: ${resource.url}`);
    } catch {
      error(file, item, `url is not a valid URL: ${resource.url}`);
    }
    if (
      resource.year !== undefined &&
      (!Number.isInteger(resource.year) ||
        resource.year < 1500 ||
        resource.year > new Date().getFullYear())
    )
      error(file, item, `year ${resource.year} is not plausible`);
    if (resource.kind === "book" && resource.year === undefined)
      warning(file, item, "book without a year");
    if (typeof resource.free !== "boolean") error(file, item, "free must be a boolean");
  }
  for (const dupe of duplicates(EXCERPTS.map((excerpt) => excerpt.id)))
    error(file, `excerpt:${dupe}`, "duplicate excerpt id");
  for (const excerpt of EXCERPTS) {
    if (!wantId(excerpt.id)) continue;
    count("excerpts");
    const item = `excerpt:${excerpt.id}`;
    if (!["quote", "idea"].includes(excerpt.kind))
      error(file, item, `kind "${excerpt.kind}" is invalid`);
    for (const key of ["text", "author"])
      if (!nonEmpty(excerpt[key])) error(file, item, `${key} is empty`);
    if (!SKILLS.includes(excerpt.topic))
      error(file, item, `topic "${excerpt.topic}" is not a skill`);
  }
  for (const dupe of duplicates(STAGES.map((stage) => stage.id)))
    error(file, `stage:${dupe}`, "duplicate stage id");
  const chapterIds = new Set(CHAPTERS.map((chapter) => chapter.id));
  const covered = new Map();
  STAGES.forEach((stage, index) => {
    if (!wantId(stage.id)) return;
    count("stages");
    const item = `stage:${stage.id}`;
    if (stage.number !== index + 1)
      error(file, item, `stage number ${stage.number} should be ${index + 1}`);
    for (const key of ["title", "goal", "milestone"])
      if (!nonEmpty(stage[key])) error(file, item, `${key} is empty`);
    if (!["beginner", "improver", "advanced"].includes(stage.level))
      error(file, item, `level "${stage.level}" is invalid`);
    if (!stage.chapterIds?.length)
      error(file, item, "no chapterIds (onboarding starts the learner at chapterIds[0])");
    for (const id of stage.chapterIds ?? []) {
      if (!chapterIds.has(id)) error(file, item, `chapterId "${id}" does not exist in lessons.ts`);
      covered.set(id, [...(covered.get(id) ?? []), stage.id]);
    }
    if (!stage.resourceIds?.length) error(file, item, "no resourceIds");
    for (const id of stage.resourceIds ?? [])
      if (!resourceIds.has(id)) error(file, item, `resourceId "${id}" does not exist`);
    for (const dupe of duplicates(stage.resourceIds ?? []))
      error(file, item, `resourceId "${dupe}" listed twice`);
  });
  if (!filtered) {
    for (const id of chapterIds) {
      const stages = covered.get(id) ?? [];
      if (stages.length !== 1)
        warning(
          file,
          "STAGES",
          `chapter "${id}" belongs to ${stages.length} stages (${stages.join(", ") || "none"}); the roadmap expects exactly one`,
        );
    }
    for (const level of LEARNER_LEVELS) {
      const stage = stageForLevel(level);
      if (!stage) error(file, "stageForLevel", `no stage for level "${level}"`);
      for (const goal of LEARNER_GOALS) {
        for (const minutes of [10, 20, 40]) {
          const plan = planFor(level, goal, minutes);
          if (plan.picks.length !== plan.stage.resourceIds.length)
            error(
              file,
              "planFor",
              `planFor(${level}, ${goal}, ${minutes}) drops unknown resources`,
            );
        }
      }
    }
  }
}

// ── Cross references used by pages ────────────────────────────────────────

function checkCrossReferences() {
  if (filtered) return;
  const lessonIds = new Set(ALL_LESSONS.map((lesson) => lesson.id));
  const first = nextLessonId({});
  if (!lessonIds.has(first))
    error("lessons", "nextLessonId", `nextLessonId({}) returns unknown lesson "${first}"`);
  for (const stage of STAGES) {
    const start = stage.chapterIds?.[0];
    if (start && !chapterById(start))
      error(
        "library",
        `stage:${stage.id}`,
        `onboarding starts at chapter "${start}", which does not exist`,
      );
    if (start && !lessonIds.has(nextLessonId({}, start)))
      error("lessons", "nextLessonId", `nextLessonId for starting chapter "${start}" is unknown`);
  }
  const day = new Date(Date.UTC(2026, 0, 1, 12));
  const dailyIds = new Set();
  for (let i = 0; i < 731; i += 1) {
    const date = new Date(day.getTime() + i * 86_400_000);
    const puzzle = dailyPuzzle(date);
    if (!puzzle || !puzzleById(puzzle.id)) {
      error(
        "puzzles",
        "dailyPuzzle",
        `dailyPuzzle(${date.toISOString().slice(0, 10)}) does not resolve to a puzzle`,
      );
      break;
    }
    dailyIds.add(puzzle.id);
  }
  if (dailyIds.size < Math.min(PUZZLES.length, 2))
    warning(
      "puzzles",
      "dailyPuzzle",
      `only ${dailyIds.size} distinct daily puzzles over two years`,
    );
  const classic = VAULT_GAMES[0];
  if (!classic?.moments?.[1])
    error(
      "vault",
      "VAULT_GAMES[0]",
      "the home page shows VAULT_GAMES[0].moments[1], which does not exist",
    );
}

// ── Run ───────────────────────────────────────────────────────────────────

const started = performance.now();
if (wantFile("lessons")) checkLessons();
if (wantFile("puzzles")) checkPuzzles();
if (wantFile("openings")) checkOpenings();
if (wantFile("vault")) checkVault();
if (wantFile("library")) checkLibrary();
checkCrossReferences();
const elapsedMs = Math.round(performance.now() - started);

const errors = issues.filter((entry) => entry.severity === "error");
const warnings = issues.filter((entry) => entry.severity === "warning");
const byFile = {};
for (const entry of issues) {
  byFile[entry.file] ??= { errors: 0, warnings: 0 };
  byFile[entry.file][entry.severity === "error" ? "errors" : "warnings"] += 1;
}
const report = {
  tool: "validate-content",
  generatedAt: new Date().toISOString(),
  filters: { file: options.file ?? null, id: options.id ?? null },
  elapsedMs,
  checked,
  summary: { errors: errors.length, warnings: warnings.length, byFile },
  issues,
};

if (options.out)
  writeFileSync(resolve(process.cwd(), options.out), `${JSON.stringify(report, null, 2)}\n`);

if (options.json) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} else {
  const color = process.stdout.isTTY && !process.env.NO_COLOR;
  const paint = (code, text) => (color ? `\u001b[${code}m${text}\u001b[0m` : text);
  const files = [...new Set(issues.map((entry) => entry.file))];
  for (const fileName of files) {
    console.log(`\n${paint("1", fileName)}`);
    const items = [
      ...new Set(issues.filter((entry) => entry.file === fileName).map((entry) => entry.item)),
    ];
    for (const item of items) {
      console.log(`  ${paint("36", item)}`);
      for (const entry of issues.filter(
        (candidate) => candidate.file === fileName && candidate.item === item,
      )) {
        const tag = entry.severity === "error" ? paint("31", "error  ") : paint("33", "warning");
        console.log(`    ${tag} ${entry.message}`);
      }
    }
  }
  const scope = Object.entries(checked)
    .map(([key, value]) => `${value} ${key}`)
    .join(", ");
  console.log(`\nChecked ${scope} in ${elapsedMs} ms.`);
  console.log(
    `${errors.length ? paint("31", `${errors.length} error(s)`) : paint("32", "0 errors")}, ${warnings.length} warning(s).`,
  );
}

process.exit(errors.length || (options.strict && warnings.length) ? 1 : 0);

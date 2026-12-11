// Run: node src/lib/progress-merge.check.mjs
import assert from "node:assert/strict";

import { progressDataSchema } from "@howthefuckchess/api/progress";

import { ACTIVITY_LIMIT, canonicalJson, mergeProgress, rebaseProgress } from "./progress-merge.ts";

const DEFAULTS = {
  onboarded: false,
  profile: {
    name: "",
    level: "curious",
    goal: "understand",
    startingChapter: "zero",
    minutes: 20,
    calibratedAt: null,
  },
  xp: 0,
  streak: 0,
  bestStreak: 0,
  lastActiveDay: null,
  completed: {},
  stepMemory: {},
  puzzles: {},
  puzzleRating: 800,
  puzzleAttempts: 0,
  games: { played: 0, wins: 0, losses: 0, draws: 0 },
  botGames: {},
  vaultOpened: {},
  openingLines: {},
  achievements: [],
  daily: { date: null, solved: false },
  activity: [],
  shelf: {},
  readingDay: null,
  sound: true,
};

const doc = (overrides = {}) => structuredClone({ ...DEFAULTS, ...overrides });
const at = (day, hour = 12) =>
  `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00.000Z`;
const act = (id, day, kind = "lesson") => ({
  id,
  kind,
  title: `t-${id}`,
  detail: "d",
  at: at(day),
  xp: 10,
});
const eq = (actual, expected, message) =>
  assert.equal(canonicalJson(actual), canonicalJson(expected), message);
const valid = (value, message) => {
  const parsed = progressDataSchema.safeParse(value);
  assert.ok(
    parsed.success,
    `${message}: ${parsed.success ? "" : JSON.stringify(parsed.error.issues)}`,
  );
};

/* ---------------- Two-way merge rules ---------------- */

const guest = doc({
  onboarded: true,
  profile: { ...DEFAULTS.profile, name: "Guest", level: "rules", calibratedAt: at(8) },
  xp: 300,
  streak: 4,
  bestStreak: 4,
  lastActiveDay: "2026-12-09",
  completed: {
    a: { lessonId: "a", at: at(1), xp: 50, mistakes: 1 },
    b: { lessonId: "b", at: at(9), xp: 40, mistakes: 0 },
  },
  stepMemory: { a: 3, c: 7 },
  puzzles: { p1: { at: at(2), attempts: 3 }, p2: { at: at(9), attempts: 1 } },
  puzzleRating: 950,
  puzzleAttempts: 12,
  games: { played: 5, wins: 2, losses: 2, draws: 1 },
  botGames: { intern: { played: 5, wins: 2, losses: 2, draws: 1 } },
  vaultOpened: { g1: { at: at(3), guessed: 1, moments: ["m1"] } },
  openingLines: { "o:1": { at: at(4) } },
  achievements: ["first"],
  daily: { date: "2026-12-09", solved: true },
  activity: [act("x3", 9), act("x2", 5), act("x1", 1)],
  shelf: { book1: at(2) },
  readingDay: "2026-12-09",
  sound: true,
});

const account = doc({
  onboarded: false,
  profile: { ...DEFAULTS.profile, name: "Account", level: "club", calibratedAt: at(6) },
  xp: 500,
  streak: 9,
  bestStreak: 12,
  lastActiveDay: "2026-12-07",
  completed: {
    a: { lessonId: "a", at: at(5), xp: 12, mistakes: 0 },
    z: { lessonId: "z", at: at(2), xp: 30, mistakes: 2 },
  },
  stepMemory: { a: 5 },
  puzzles: { p1: { at: at(6), attempts: 1 } },
  puzzleRating: 1200,
  puzzleAttempts: 4,
  games: { played: 3, wins: 3, losses: 0, draws: 0 },
  botGames: {
    intern: { played: 1, wins: 1, losses: 0, draws: 0 },
    shark: { played: 2, wins: 2, losses: 0, draws: 0 },
  },
  vaultOpened: {
    g1: { at: at(7), guessed: 1, moments: ["m2"] },
    g2: { at: at(1), guessed: 0, moments: [] },
  },
  openingLines: { "o:1": { at: at(1) }, "o:2": { at: at(2) } },
  achievements: ["chapter"],
  daily: { date: "2026-12-08", solved: true },
  activity: [act("y2", 7), act("x2", 5), act("y1", 3)],
  shelf: { book1: at(4), book2: at(1) },
  readingDay: "2026-12-01",
  sound: false,
});

valid(guest, "fixture guest");
valid(account, "fixture account");

const merged = mergeProgress(guest, account);
valid(merged, "merged document");

assert.equal(merged.onboarded, true, "onboarded = either");
assert.equal(merged.profile.name, "Guest", "profile from the later calibratedAt");
assert.equal(merged.xp, 500, "xp = max");
assert.equal(merged.puzzleAttempts, 12, "puzzleAttempts = max");
assert.equal(merged.puzzleRating, 950, "rating from the side with more attempts");
eq(merged.games, { played: 5, wins: 3, losses: 2, draws: 1 }, "games counters = max each");
eq(
  merged.botGames,
  {
    intern: { played: 5, wins: 2, losses: 2, draws: 1 },
    shark: { played: 2, wins: 2, losses: 0, draws: 0 },
  },
  "botGames: union, counters = max",
);
assert.equal(merged.bestStreak, 12, "bestStreak = max");
assert.equal(merged.streak, 4, "streak from the most recent lastActiveDay");
assert.equal(merged.lastActiveDay, "2026-12-09");
eq(Object.keys(merged.completed).sort(), ["a", "b", "z"], "completed: union");
assert.equal(merged.completed.a.at, at(5), "completed: newer at wins");
eq(merged.stepMemory, { a: 5, c: 7 }, "stepMemory: union, furthest step");
eq(merged.puzzles.p1, { at: at(6), attempts: 3 }, "puzzles: newer at, most attempts");
assert.ok(merged.puzzles.p2, "puzzles: union");
eq(
  merged.vaultOpened.g1,
  { at: at(7), guessed: 2, moments: ["m2", "m1"] },
  "vault: newer entry, moments united",
);
assert.ok(merged.vaultOpened.g2, "vault: union");
eq(
  merged.openingLines,
  { "o:1": { at: at(4) }, "o:2": { at: at(2) } },
  "openingLines: union, newer at",
);
eq(merged.shelf, { book1: at(4), book2: at(1) }, "shelf: union, later save");
eq(merged.achievements, ["chapter", "first"], "achievements: union");
eq(merged.daily, { date: "2026-12-09", solved: true }, "daily: later date");
assert.equal(merged.readingDay, "2026-12-09", "readingDay: later date");
eq(
  merged.activity.map((entry) => entry.id),
  ["x3", "y2", "x2", "y1", "x1"],
  "activity: union by id, newest first",
);
assert.equal(merged.sound, false, "sound: muted wins");

// Activity is capped at the schema maximum, keeping the newest.
const many = (prefix, count) =>
  Array.from({ length: count }, (_, index) => ({
    ...act(`${prefix}${index}`, 1),
    at: new Date(Date.UTC(2026, 0, 1) + index * 60_000).toISOString(),
  })).reverse();
const capped = mergeProgress(doc({ activity: many("a", 150) }), doc({ activity: many("b", 150) }));
assert.equal(capped.activity.length, ACTIVITY_LIMIT, "activity capped");
assert.equal(ACTIVITY_LIMIT, 200, "cap matches PROGRESS_MAX_ACTIVITY");
assert.ok(
  capped.activity.every((entry, index, list) => index === 0 || entry.at <= list[index - 1].at),
  "activity sorted",
);
valid(capped, "capped document");

/* ---------------- Algebraic properties ---------------- */

eq(mergeProgress(guest, guest), guest, "idempotent: merge(a, a) = a");
eq(mergeProgress(account, account), account, "idempotent: merge(b, b) = b");
eq(mergeProgress(merged, merged), merged, "idempotent on a merge result");
eq(mergeProgress(guest, account), mergeProgress(account, guest), "commutative");
eq(mergeProgress(merged, guest), merged, "absorbs: merging a side again changes nothing");
eq(mergeProgress(doc(), guest), guest, "defaults are neutral");

// Ties are broken by content, so the result never depends on argument order.
const tieA = doc({ completed: { a: { lessonId: "a", at: at(5), xp: 10, mistakes: 0 } } });
const tieB = doc({ completed: { a: { lessonId: "a", at: at(5), xp: 99, mistakes: 3 } } });
eq(mergeProgress(tieA, tieB), mergeProgress(tieB, tieA), "commutative on timestamp ties");

// Pseudo-random documents: commutativity and idempotence hold for all of them.
let seed = 42;
const rand = (n) => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return seed % n;
};
const randomDoc = () => {
  const lessons = {};
  for (let i = 0; i < rand(6); i += 1) {
    const id = `l${rand(8)}`;
    lessons[id] = { lessonId: id, at: at(1 + rand(9), rand(23)), xp: rand(100), mistakes: rand(4) };
  }
  const activity = Array.from({ length: rand(8) }, () => act(`r${rand(20)}`, 1 + rand(9)));
  const unique = [...new Map(activity.map((entry) => [entry.id, entry])).values()].sort((x, y) =>
    x.at === y.at ? (x.id < y.id ? 1 : -1) : x.at < y.at ? 1 : -1,
  );
  const day = rand(3) === 0 ? null : `2026-12-0${1 + rand(9)}`;
  return doc({
    onboarded: rand(2) === 1,
    xp: rand(1000),
    streak: rand(10),
    bestStreak: 10 + rand(10),
    lastActiveDay: day,
    completed: lessons,
    stepMemory: { [`l${rand(4)}`]: rand(9) },
    puzzleRating: 400 + rand(1000),
    puzzleAttempts: rand(30),
    games: { played: rand(9), wins: rand(9), losses: rand(9), draws: rand(9) },
    botGames: rand(2) ? { regular: { played: rand(5), wins: rand(5), losses: 0, draws: 0 } } : {},
    achievements: rand(2) ? ["first"] : [],
    activity: unique,
    shelf: rand(2) ? { [`b${rand(3)}`]: at(1 + rand(9)) } : {},
    readingDay: rand(2) ? `2026-12-0${1 + rand(9)}` : null,
    sound: rand(2) === 1,
  });
};
for (let round = 0; round < 300; round += 1) {
  const a = randomDoc();
  const b = randomDoc();
  const ab = mergeProgress(a, b);
  eq(ab, mergeProgress(b, a), `fuzz ${round}: commutative`);
  eq(mergeProgress(a, a), a, `fuzz ${round}: idempotent`);
  eq(mergeProgress(ab, ab), ab, `fuzz ${round}: idempotent on result`);
  eq(mergeProgress(ab, a), ab, `fuzz ${round}: absorbs`);
  valid(ab, `fuzz ${round}: valid`);
}

/* ---------------- Three-way rebase ---------------- */

const base = doc({
  onboarded: true,
  xp: 100,
  puzzleAttempts: 10,
  puzzleRating: 900,
  games: { played: 2, wins: 1, losses: 1, draws: 0 },
  completed: { a: { lessonId: "a", at: at(1), xp: 50, mistakes: 0 } },
  shelf: { book1: at(1), book2: at(1) },
  activity: [act("base1", 1)],
  lastActiveDay: "2026-12-01",
  streak: 1,
  bestStreak: 1,
});
// This device: a lesson (+50 XP), unsaved book2, a game.
const local = doc({
  ...base,
  xp: 150,
  games: { played: 3, wins: 2, losses: 1, draws: 0 },
  completed: { ...base.completed, b: { lessonId: "b", at: at(3), xp: 50, mistakes: 0 } },
  shelf: { book1: at(1) },
  activity: [act("local1", 3), ...base.activity],
  lastActiveDay: "2026-12-03",
  streak: 1,
});
// Another device, saved first: a puzzle (+25 XP), rating moved.
const remote = doc({
  ...base,
  xp: 125,
  puzzleAttempts: 11,
  puzzleRating: 930,
  puzzles: { p1: { at: at(2), attempts: 1 } },
  activity: [act("remote1", 2), ...base.activity],
  lastActiveDay: "2026-12-02",
  streak: 2,
  bestStreak: 2,
});

const rebased = rebaseProgress(base, local, remote);
valid(rebased, "rebased document");
assert.equal(rebased.xp, 175, "rebase: XP from both devices adds up");
assert.equal(rebased.puzzleAttempts, 11, "rebase: remote-only counter kept");
assert.equal(rebased.puzzleRating, 930, "rebase: remote-only rating change kept");
eq(rebased.games, { played: 3, wins: 2, losses: 1, draws: 0 }, "rebase: local-only counters kept");
eq(Object.keys(rebased.completed).sort(), ["a", "b"], "rebase: local lesson kept");
assert.ok(rebased.puzzles.p1, "rebase: remote puzzle kept");
eq(rebased.shelf, { book1: at(1) }, "rebase: local unsave respected");
eq(
  rebased.activity.map((entry) => entry.id),
  ["local1", "remote1", "base1"],
  "rebase: activity from both sides",
);
assert.equal(rebased.lastActiveDay, "2026-12-03", "rebase: most recent day");
assert.equal(rebased.bestStreak, 2, "rebase: best streak kept");

// Both devices changed the rating: the local delta applies on top of the remote value.
const ratingBoth = rebaseProgress(
  base,
  doc({ ...base, puzzleRating: 880, puzzleAttempts: 11 }),
  doc({ ...base, puzzleRating: 930, puzzleAttempts: 11 }),
);
assert.equal(ratingBoth.puzzleRating, 910, "rebase: rating deltas combine");
assert.equal(ratingBoth.puzzleAttempts, 12, "rebase: attempts deltas combine");

// One game against the same bot on each device: two games, not one.
const botBase = doc({ ...base, botGames: { intern: { played: 1, wins: 0, losses: 1, draws: 0 } } });
const botLocal = doc({
  ...botBase,
  botGames: { intern: { played: 2, wins: 1, losses: 1, draws: 0 } },
});
const botRemote = doc({
  ...botBase,
  botGames: {
    intern: { played: 2, wins: 1, losses: 1, draws: 0 },
    ghost: { played: 1, wins: 0, losses: 0, draws: 1 },
  },
});
eq(
  rebaseProgress(botBase, botLocal, botRemote).botGames,
  {
    ghost: { played: 1, wins: 0, losses: 0, draws: 1 },
    intern: { played: 3, wins: 2, losses: 1, draws: 0 },
  },
  "rebase: bot records add up",
);

eq(rebaseProgress(base, base, remote), remote, "rebase: no local change → remote");
eq(rebaseProgress(base, local, base), local, "rebase: no remote change → local");
eq(rebaseProgress(base, local, local), local, "rebase: same change on both sides is not doubled");
eq(rebaseProgress(base, base, base), base, "rebase: identity");
eq(
  rebaseProgress(null, guest, account),
  mergeProgress(guest, account),
  "rebase without base = merge",
);

// A reset on another device wins over everything this device had not changed.
const wiped = doc();
const afterReset = rebaseProgress(base, local, wiped);
valid(afterReset, "rebase over a reset");
assert.equal(afterReset.xp, 50, "reset: only the XP earned locally since survives");
eq(
  Object.keys(afterReset.completed),
  ["b"],
  "reset: only the lesson finished locally since survives",
);
eq(
  afterReset.activity.map((entry) => entry.id),
  ["local1"],
  "reset: old activity stays gone",
);
eq(afterReset.shelf, {}, "reset: old saved books stay gone");
eq(
  afterReset.games,
  { played: 1, wins: 1, losses: 0, draws: 0 },
  "reset: only the new game counts",
);

// Remote deleted something this device did not touch: it stays deleted.
const remoteUnsave = doc({ ...base, shelf: { book2: at(1) } });
eq(rebaseProgress(base, local, remoteUnsave).shelf, {}, "rebase: deletions on both sides");

// Rebase is order-insensitive for independent changes on each side.
for (let round = 0; round < 200; round += 1) {
  const start = randomDoc();
  const left = mergeProgress(start, randomDoc());
  const right = mergeProgress(start, randomDoc());
  const result = rebaseProgress(start, left, right);
  valid(result, `rebase fuzz ${round}: valid`);
  eq(rebaseProgress(start, start, right), right, `rebase fuzz ${round}: remote only`);
  eq(rebaseProgress(start, left, start), left, `rebase fuzz ${round}: local only`);
  assert.ok(result.xp >= Math.max(left.xp, right.xp), `rebase fuzz ${round}: xp never drops`);
}

console.log("ok · progress merge (two-way rules, commutativity, idempotence, three-way rebase)");

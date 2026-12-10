// Run: node src/lib/content/library.check.mjs
import assert from "node:assert/strict";
import { EXCERPTS, RESOURCES, STAGES, dailyRoutine, planFor } from "./library.ts";

for (const goal of ["understand", "win", "create", "curiosity"]) {
  for (const minutes of [10, 20, 40]) {
    const blocks = dailyRoutine(goal, minutes);
    const total = blocks.reduce((sum, block) => sum + block.minutes, 0);
    assert.equal(total, minutes, `${goal}/${minutes} adds up`);
    assert.ok(blocks.every((block) => block.minutes >= 5 && block.minutes % 5 === 0), `${goal}/${minutes} uses 5-min blocks`);
  }
}
assert.deepEqual(dailyRoutine("win", 40), [{ kind: "puzzle", minutes: 20 }, { kind: "game", minutes: 10 }, { kind: "lesson", minutes: 10 }]);
assert.equal(planFor("stuck", "win", 20).stage.id, "tactics");

const ids = new Set(RESOURCES.map((resource) => resource.id));
assert.equal(ids.size, RESOURCES.length, "resource ids are unique");
for (const stage of STAGES) for (const id of stage.resourceIds) assert.ok(ids.has(id), `${stage.id} → ${id} exists`);
assert.ok(RESOURCES.every((resource) => resource.url.startsWith("https://")), "links are https");
assert.equal(new Set(EXCERPTS.map((excerpt) => excerpt.id)).size, EXCERPTS.length, "excerpt ids are unique");
console.log(`ok · ${RESOURCES.length} resources, ${EXCERPTS.length} excerpts, ${STAGES.length} stages`);

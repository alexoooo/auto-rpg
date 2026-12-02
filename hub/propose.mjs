/**
 * **One proposer for the hub's ratings** (`npm run hub:propose`): a client, like any agent, that
 * takes the `ratings` task whenever it is at `propose` and reports a fighter. Its way, one way of
 * many and nothing the hub holds to: first every mind preset (`MINDS`) with the Warrior's skills
 * that fit the body; then the best-rated fighter with one variation the game offers its body
 * (`skillsFor`) added or one it holds dropped, at random, among those not tried. It runs until
 * stopped.
 */
import "../tests/harness/preload-data.mjs";
import { execFileSync } from "node:child_process";
import { MINDS, skillsFor } from "../src/app/catalog.ts";
import { characterNamed, modelHolding } from "../src/core/bodies/models.ts";
import { EMPTY_LOADOUT } from "../src/core/bodies/items/held.ts";

const HUB = "http://localhost:5190", BY = "one-change", WAIT = 15_000;

const offered = skillsFor(modelHolding("man", EMPTY_LOADOUT)).flatMap((o) => o.variations.map((v) => `${o.skill}/${v}`));
const skills = characterNamed("warrior").skills.filter((s) => offered.includes(s));
const fighter = (mind, held) => ({ body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"], skills: [...held].sort(), mind });

const ask = async (path, body) => {
  const response = await fetch(`${HUB}${path}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  return { ok: response.ok, json: await response.json() };
};

/** The next fighter to propose, given the ratings task and the ratings so far. */
function next(task, ratings) {
  const tried = new Set(task.results.filter((r) => r.by === "hub").map((r) => JSON.stringify(r.data.configuration)));
  const fresh = (c) => !tried.has(JSON.stringify(c));
  const seed = Object.keys(MINDS).map((mind) => fighter(mind, skills)).find(fresh);
  if (seed) return seed;
  const elo = new Map(ratings.map((r) => [r.fighter, r]));
  for (const { configuration: c } of [...elo.values()].sort((p, q) => q.elo - p.elo)) {
    const changes = [...offered.filter((v) => !c.skills.includes(v)).map((v) => [...c.skills, v]), ...c.skills.map((v) => c.skills.filter((s) => s !== v))]
      .map((held) => fighter(c.mind, held)).filter(fresh);
    if (changes.length) return changes[Math.floor(Math.random() * changes.length)];
  }
  return null;
}

for (;;) {
  try {
    const { json: task } = await ask("/tasks/ratings");
    if (task.step === "propose" && !task.holder) {
      const configuration = next(task, (await ask("/ratings")).json);
      if (!configuration) { console.log("nothing left to propose"); break; }
      if ((await ask("/tasks/ratings/take", { by: BY })).ok) {
        const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
        const { json } = await ask("/tasks/ratings/result", { by: BY, commit, data: { configuration } });
        console.log(json.error ?? `proposed ${configuration.mind} with ${configuration.skills.length} skills`);
      }
    }
  } catch (error) { console.error(`the hub did not answer: ${error.message}`); }
  await new Promise((done) => setTimeout(done, WAIT));
}

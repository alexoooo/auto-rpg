/**
 * **What a start of a set with `fallen` plays and records** (`POST /tasks/rootbound`): the Warrior from 3 m off against one skeleton
 * knocked down with nothing driving it, on open ground, until it is dead or `WATCHED` s are over. It reads his kick at a fallen foe
 * with none of the Crypt's luck about it: who stands where, which foe is met and what the others do.
 */
import { game, seconds } from "./crypt-play.mjs";

const {
  CONTEXT, createSenses, createWorld, DEFAULT_ENGINE, enlist, lifeTaken, loadEngine, modelSpec, rulebook, UP, Vector3, watchBlows,
} = game;

/** How long a start is watched, s. */
const WATCHED = 90;
/** How fast the skeleton is knocked over, m/s. */
const KNOCKED = 2.4;

/**
 * What each of a start's figures is, and which way is better. Kicks are told a minute: a start ends as the skeleton
 * dies, so counted whole, three ideas that killed it sooner read as kicking less and were closed for it.
 */
export const FIGURES = {
  life: { says: `life he took from it within ${WATCHED} s, HP`, better: "higher" },
  seconds: { says: `time until it was dead, s, ${WATCHED} where it lived`, better: "lower" },
  falls: { says: "times he went down", better: "lower" },
  down: { says: "time he lay on the ground, s", better: "lower" },
  kicks: { says: "low kicks begun a minute", better: null },
  given: { says: "low kicks ended before the leg drove", better: "lower" },
};

/** One start: how it lies and where he comes from go by `seed`. */
export async function fallen({ seed, mind, skills }) {
  const world = createWorld(await loadEngine(DEFAULT_ENGINE)), rules = rulebook("arena");
  world.physics.addFixedBox([0, -.5, 0], [60, 1, 60]);
  const given = { rules, senses: createSenses(world), catalog: CONTEXT.catalog, solids: [], out: () => false };
  const foe = enlist(world, { ...given, id: "foe", side: "foes", name: "foe", spec: modelSpec("skeleton"), at: [0, 0, .9],
    heading: seed * 2.4, mind: { kind: "noop:mind" }, orders: () => null });
  const man = enlist(world, { ...given, id: "man", side: "man", name: "man", spec: { ...modelSpec("man"), ...skills && { skills } },
    at: [.3 * Math.cos(seed), 0, 3], heading: Math.PI, mind, orders: () => ({ foes: ["foe"], face: null }) });
  let life = 0;
  const watch = watchBlows(world, [man, foe], rules, ({ sides }) => {
    for (const side of sides) if (side.fighter === foe.id) life += lifeTaken(side);
  });
  try {
    const way = [Math.sin(seed * 1.7), Math.cos(seed * 1.7)];
    for (const { body, rigid, pose } of foe.built.segments.values())
      body.applyImpulse(new Vector3(way[0], 0, way[1]).scale(KNOCKED * rigid.mass), pose.position.clone());
    // Each time he goes down, by the Crypt's rule: down again within `UP` s, he had not risen; and each kick, its stages as they came.
    const falls = [], kicks = [];
    let doing = null, fell = false, kicking = false;
    while (world.time < WATCHED && foe.pool.ending() === null) {
      world.step();
      const { report } = man.minded, kick = report.actions?.find(({ action }) => action === "low-kick");
      if (kick && !kicking) kicks.push({ at: seconds(world.time), foot: kick.effector, stages: [], life });
      if (kick && kicks.at(-1).stages.at(-1) !== kick.stage) kicks.at(-1).stages.push(kick.stage);
      if (!kick && kicking) kicks.at(-1).life = seconds(life - kicks.at(-1).life);
      kicking = !!kick;
      if (man.body.down) {
        const last = falls.at(-1);
        if (!fell && !(last && world.time - last.at - last.down < UP)) falls.push({ at: seconds(world.time), doing, down: 0 });
        falls.at(-1).down = seconds(world.time - falls.at(-1).at);
      } else doing = report.engagement?.phase ?? null;
      fell = man.body.down;
    }
    if (kicking) kicks.at(-1).life = seconds(life - kicks.at(-1).life);
    return { observations: [], result: { kicks, falls, figures: {
      life: seconds(life), seconds: seconds(world.time), falls: falls.length, down: seconds(falls.reduce((sum, { down }) => sum + down, 0)),
      kicks: seconds(kicks.length * 60 / world.time), given: kicks.filter(({ stages }) => !stages.includes("extend")).length,
    } } };
  } finally {
    watch.dispose();
    for (const { body } of [man, foe]) body.dispose();
    world.dispose();
  }
}

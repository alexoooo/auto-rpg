import type { PhysicsEngine } from "../physics/engine.ts";
import type { Hook, StepHook, StepHost } from "../bodies/step-host.ts";
import { sourced, type Quantity } from "../quantity.ts";
import { loadState, type Saved } from "../state.ts";
import type { SensesHub } from "./senses.ts";

/** The fixed step's rate: physics and control run at 120 Hz. */
export const PHYSICS_HZ: Quantity<number> = sourced(120, "Hz", "physics-rate", "physics and control at 120 Hz");

/**
 * **The command's delay**, steps: a mind's command, made on a step, is applied that many steps
 * later, so the world can step while its minds think (`embody`). The same in every world, on one
 * thread or many, so a bout is the same whatever runs its minds. The game's is one step, at which
 * motor control holds balance and the rise.
 */
export const COMMAND_DELAY: Quantity<number> = sourced(1, "1", "command-delay",
  "one step: motor control holds balance and the rise a step late");

/**
 * **Where a world's minds run apart from it**, as the world steps it: the place itself is the minds'
 * (`MindPlace`, `src/minds/seat/apart.ts`); the world only sends, once its preparing hooks have
 * run, what they asked of the minds there, so the minds step together.
 */
export interface MindsApart {
  dispatch(): void;
}

/**
 * **The world**: one fixed step that owns physics, control and the clock. The page, the Node stand
 * and the research runners all advance it through `step` (or `advance`, which turns elapsed time
 * into whole steps), and nothing else moves its bodies or its clock.
 *
 * A step is: the sensing hooks; the preparing hooks (each body made ready to be read, and a mind on
 * a mirror or apart handed what it reads), then what they asked of minds apart is sent; the step
 * hooks, in the order they were added (minds, motor control, the muscle driver); then one solver
 * step of `dt`, which writes every body's pose; then the clock advances and the post-physics hooks
 * observe the completed interval; then the after-step hooks (events and readings). The physics is
 * the engine's the world was made with (`src/core/physics/engine.ts`). Nothing draws it: a page
 * draws what the steps produced, and drawing never advances it. The clock is the count of steps;
 * `time` is that count over the rate, not a sum of deltas.
 *
 * A hook added while its own list runs waits for the next step, but an after-step hook added by a
 * step hook runs in the same step. A hook removed stops at once.
 */
export interface World extends StepHost {
  /** Steps a second. */
  readonly hz: number;
  /**
   * Where the minds a fight makes run (`MindPlace`, `src/minds/seat/apart.ts`): apart from the
   * world, each on a mirror of its body, or, null, in the world's own thread on its mirror. A bout is
   * the same either way, step for step.
   */
  readonly minds: MindsApart | null;
  /** Steps taken since the world was made. */
  readonly steps: number;
  /** Seconds since the world was made: `steps / hz`. */
  readonly time: number;
  /** Its memory (`src/core/state.ts`): the steps taken, the time `advance` owes. The physics saves its own (`PhysicsWorld.save`). */
  readonly state: object;
  /**
   * Run `hook` first in every step, before every `beforeStep` hook, after the sensing hooks added
   * before it: what reads the world for the minds, so that every mind in a step decides on the
   * same moment.
   */
  sense(hook: StepHook): Hook;
  /** Observe each completed solver interval after the clock advances, before any after-step event can change a body. */
  afterPhysics(hook: StepHook): Hook;
  /** Run `hook` each time the world is put back where a save left it (`loaded`), after the hooks added before it. */
  onLoad(hook: StepHook): Hook;
  /**
   * Run the load hooks. The world and what hangs on it has been put back where a save left it, its
   * physics and its state: what shows its bodies to their minds (`Mirror`) shows them again.
   * `loadWorld` calls this as the last part of a load, and nothing else does.
   */
  loaded(): void;
  /** Take `n` steps. */
  step(n?: number): void;
  /**
   * Take the whole steps `seconds` of elapsed time owes, carrying the remainder to the next call,
   * but at most `most`: a page that falls behind runs slow rather than catching up in a burst, and
   * the time it could not take is dropped. Returns the steps taken.
   */
  advance(seconds: number, most?: number): number;
  dispose(): void;
}

interface WorldOptions {
  /** Steps a second; the game's rate (`PHYSICS_HZ`) unless a finer reference is asked for. */
  readonly hz?: number;
  /** Standard gravity, or none, for reading a body alone. */
  readonly gravity?: boolean;
  readonly actuation?: World["actuation"];
  /** The command's delay, steps; the game's (`COMMAND_DELAY`) unless a study asks for another. */
  readonly delay?: number;
  /** Where a fight's minds run (`World.minds`); in the world's thread unless given. */
  readonly minds?: MindsApart;
}

/** A world with a physics of `engine`'s own: make it before any body. The caller loads the engine (`loadEngine`). */
export function createWorld(engine: PhysicsEngine, options: WorldOptions = {}): World {
  const { hz = PHYSICS_HZ.value, gravity = true, actuation = "symmetric", delay = COMMAND_DELAY.value, minds = undefined } = options;
  if (actuation !== "symmetric" && actuation !== "directional") throw new Error(`unknown actuation ${String(actuation)}`);
  if (!(Number.isInteger(delay) && delay >= 1)) throw new Error(`a command's delay is at least one whole step, not ${String(delay)}`);
  const physics = engine.createPhysics({ hz, gravity });
  const dt = 1 / hz;
  const sensing: HookEntry[] = [];
  const preparing: HookEntry[] = [];
  const before: HookEntry[] = [];
  const observed: HookEntry[] = [];
  const after: HookEntry[] = [];
  const loading: HookEntry[] = [];
  const state = { steps: 0, owed: 0 };
  let disposed = false;

  const add = (list: HookEntry[], run: StepHook): Hook => {
    const entry: HookEntry = { run, live: true };
    list.push(entry);
    return {
      dispose: () => {
        entry.live = false;
        const i = list.indexOf(entry);
        if (i >= 0) list.splice(i, 1);
      },
    };
  };
  const runAll = (list: HookEntry[]) => {
    // A snapshot, so a hook added to this list now waits for the next step; one removed now is skipped.
    for (const entry of list.slice()) if (entry.live) entry.run(dt);
  };

  const world: World = {
    // A mind a step or more behind its body decides on its mirror, its motor part carrying out the decision on the body as it is.
    physics, hz, dt, delay, state, minds: minds ?? null,
    get actuation() { return actuation; },
    get steps() { return state.steps; },
    get time() { return state.steps / hz; },
    sense: (hook) => add(sensing, hook),
    prepare: (hook) => add(preparing, hook),
    beforeStep: (hook) => add(before, hook),
    afterPhysics: (hook) => add(observed, hook),
    afterStep: (hook) => add(after, hook),
    onLoad: (hook) => add(loading, hook),
    loaded() { runAll(loading); },
    step(n = 1) {
      if (disposed) throw new Error("the world was disposed");
      for (let i = 0; i < n; i++) {
        runAll(sensing);
        runAll(preparing);
        minds?.dispatch();
        runAll(before);
        physics.step(dt);
        state.steps += 1;
        runAll(observed);
        runAll(after);
      }
    },
    advance(seconds, most = Infinity) {
      state.owed += seconds;
      let taken = 0;
      // A step is owed once its whole length has passed, give or take the float sum's rounding.
      while (state.owed >= dt - 1e-9 && taken < most) {
        world.step();
        state.owed -= dt;
        taken += 1;
      }
      if (state.owed >= dt) state.owed %= dt;
      return taken;
    },
    dispose() {
      disposed = true;
      sensing.length = 0;
      preparing.length = 0;
      before.length = 0;
      observed.length = 0;
      after.length = 0;
      loading.length = 0;
      physics.dispose();
    },
  };
  return world;
}

/** A world saved whole: its physics (`PhysicsWorld.save`) and the state under its root (`saveState`). */
export interface WorldSave {
  readonly physics: Uint8Array;
  readonly state: Saved;
}

/** Where a world's save is put (`loadWorld`): what hangs on the world and is not the world's own. */
export interface WorldLoad {
  /** The state root the save's state was saved from. It is the caller's: a bout's, a lone body's, a stand's. */
  readonly root: object;
  /** The world's senses hub, or null where its bodies sense no other (a stand). */
  readonly senses: SensesHub | null;
  /** Objects under the root that stay as they are, whatever was saved in their slots (`loadState`). */
  readonly kept: readonly object[];
}

/**
 * **Put `world` back where `saved` left one**, so that the next step is the step that followed the
 * save. It is the only way a world is loaded, because its four parts are only right in this order:
 *
 * 1. the physics is loaded, which puts every body's pose back;
 * 2. the state under the root is loaded, the senses' frames among it;
 * 3. the senses show each body again from its loaded frames;
 * 4. the world's load hooks run (`World.onLoad`), which write each body for its mind from the
 *    poses and from what the senses now show.
 *
 * The senses are shown here and not by a load hook of the hub's. Hooks run in the order they were
 * added, and a hub is sometimes made after the bodies, so its hook would run after theirs.
 */
export function loadWorld(world: World, saved: WorldSave, { root, senses, kept }: WorldLoad): void {
  world.physics.load(saved.physics);
  loadState(root, saved.state, kept);
  senses?.show();
  world.loaded();
}

interface HookEntry {
  readonly run: StepHook;
  live: boolean;
}

import { scopedAsync } from "../core/construction.ts";
import type { Refused } from "../core/refusal.ts";
import { supportHeight } from "../control/support-reference.ts";
import type { BodyControl } from "../core/bodies/body-control.ts";
import { Vector3 } from "../core/math/vector.ts";
import { addArenaSolids } from "../game/arena/solids.ts";
import { commandedBody } from "../minds/seat/host.ts";
import { plainHandle } from "../minds/mind.ts";
import { buildBody, type BuiltBody } from "../core/bodies/build/build-body.ts";
import { loadEngine } from "../core/physics/engines.ts";
import { withLoadout, type Carried } from "../core/bodies/items/carried.ts";
import { filledOf, motorAndGuardOf } from "../skills/assembly/filled.ts";
import { guardConfigs } from "../skills/assembly/guards.ts";
import {
  poseDrive, type TechniqueEnd, type TechniqueName, type TechniquePart, type TechniqueRun,
} from "../skills/recovery/shared/technique.ts";
import type { GroundReading } from "../control/ground-reading.ts";
import { feetOf } from "../control/support.ts";
import { cos, sin } from "../core/math/real.ts";
import { modelSpec, type HumanoidModel } from "../core/bodies/models.ts";
import { guardPosture } from "../skills/guard/shared/guard.ts";
import { withVariations, type BodySpec } from "../core/bodies/spec/body.ts";
import { createWorld, type World } from "../core/world/world.ts";
import { groundPlacement, type GROUND_POSTURES } from "../game/lab/ground-starts.ts";
import type { LabAddress } from "../game/lab/scenarios.ts";
import type { CaseWorld, Json, Reader, WorldKind } from "./evaluation.ts";
import type { FallPlacement } from "./fall.ts";
import { type GameContext, perContext } from "../game/context.ts";

/**
 * One case, as plain data: the body, what its right hand holds and its left (empty where it names none), its start (placed in `posture`, or
 * standing in guard and shoved at 1 s toward `degrees` from +z by 1.5 s of its weight a kg), the
 * seed that moves a placed start's joints, and the technique played.
 */
export interface TechniqueCase {
  readonly model: HumanoidModel;
  readonly held: Carried;
  readonly left?: Carried;
  readonly seed: number;
  readonly start:
    | { readonly kind: "placed"; readonly posture: (typeof GROUND_POSTURES)[number] }
    | { readonly kind: "shoved"; readonly degrees: number };
  readonly technique: TechniqueName;
}

/**
 * How long a technique may wait for its entry to admit the body, s, from the start, or a shoved body
 * first down; how long it may run, s; how long a body it stood is watched on its feet, s; and how
 * long a body it did not take to its posture is watched
 * coming to rest, s, and how slow it is then, m/s.
 */
export const TECHNIQUE_LIMITS = Object.freeze({ admit: 2, run: 16, stood: 2, rest: 2, still: .1 });

/** The longest a case plays, s. */
export const TECHNIQUE_SECONDS =
  TECHNIQUE_LIMITS.admit * 2 + TECHNIQUE_LIMITS.run + TECHNIQUE_LIMITS.stood + TECHNIQUE_LIMITS.rest + 2;

/**
 * How far a seed moves a placed start's joints, a share of each joint's range: a posture the route
 * passes through is narrow, and the Lab's draw (`groundPlacement`) moves a kneeling body out of it.
 */
const TECHNIQUE_SPREAD = .02;

/** How a technique came to its end: one of its own (`TechniqueEnd`), never admitted, or stood and fallen again. */
type CaseEnd = TechniqueEnd | "not entered" | "fell";

/** What a case came to: the technique's end, how long it ran, s, and the body as it began and as it ended. */
export type TechniqueReading = {
  readonly end: CaseEnd;
  readonly seconds: number;
  /**
   * As it was begun: the raw position, the centre of mass's speed, m/s, the pelvis's spin, rad/s,
   * and how long it waited for its entry, s; null where it was not.
   */
  readonly entry: { readonly position: string; readonly speed: number; readonly spin: number; readonly waited: number } | null;
  /** The settled position at its end; where it ended not done, where the body came to rest (`TECHNIQUE_LIMITS.rest`). */
  readonly position: string;
};

/** The placed starts lying on the ground. */
const LYING: readonly string[] = Object.freeze(["back", "front", "left", "right"]);

/** A case's world, played a step at a time: after each step `afterStep`, until `ended`; then its `reading`. */
export interface BuiltTechnique {
  readonly world: World;
  readonly body: BuiltBody;
  readonly ended: boolean;
  afterStep(): void;
  reading(): TechniqueReading;
  dispose(): void;
}

/** The body a case plays: the model, holding what it names in each hand (`withLoadout`) and the technique among its skills. */
export function techniqueSpec(one: Pick<TechniqueCase, "model" | "held" | "left" | "technique">): BodySpec {
  const spec = withLoadout(modelSpec(one.model), { left: one.left ?? "empty", right: one.held });
  return { ...spec, skills: withVariations(spec.skills ?? [], [`${one.technique}/${one.technique}`]) };
}

/** Where a case's body is built, or why its start is refused, a sentence. */
export function techniquePlacement(one: TechniqueCase): FallPlacement {
  const ground = one.start.kind === "placed" ? { start: "placed", posture: one.start.posture } : { start: "shoved", posture: "back" };
  const spec = techniqueSpec(one);
  const address = { seed: one.seed, ground: { ...ground, level: "open", degrees: null, impulse: null, foe: 0, gusts: false } };
  return groundPlacement(spec, address as Pick<LabAddress, "seed" | "ground">, undefined, TECHNIQUE_SPREAD);
}

/** A technique case's reader: the case's own ending, and its reading. */
export function readTechnique(built: BuiltTechnique): Reader<TechniqueReading & Json> {
  return {
    afterStep: () => built.afterStep(),
    get ended() { return built.ended; },
    reading: () => built.reading() as TechniqueReading & Json,
  };
}

export const createTechnique = perContext((context: GameContext) => {
  const { partLookup } = context.catalog;
  const TECHNIQUES = context.techniques;

  /**
   * `one`'s world on `engine`: the body built in its placement on the arena's solids, under the
   * command layers with one sub-mind that plays the technique. Placed lying, or shoved once it is first
   * down (standing in guard until then), it lies slack until the technique begins; placed in any
   * other posture, it holds its placement's. The technique begins once its entry admits the body (on
   * its first side), the settled position read, within `TECHNIQUE_LIMITS.admit` s. The case ends at
   * the technique's end, `TECHNIQUE_LIMITS.stood` s after one that stands the body, or where it is not
   * entered; once it ends not done, the body lies slack until it comes to rest, for up to
   * `TECHNIQUE_LIMITS.rest` s.
   */
  async function buildTechnique(one: TechniqueCase, engine: CaseWorld["engine"]): Promise<BuiltTechnique | Refused> {
    const placement = techniquePlacement(one);
    if ("refused" in placement) return placement;
    const spec = techniqueSpec(one);
    const part: TechniquePart | undefined = TECHNIQUES[one.technique];
    if (!part) return { refused: `unknown technique ${one.technique}` };
    const refused = part.fits(spec, part.defaults, partLookup);
    if (refused) return { refused };
    return scopedAsync(async (scope) => {
      const world = scope.own(createWorld(await loadEngine(engine)));
      addArenaSolids(world.physics);
      const built = scope.own(buildBody(spec, world, placement));
      const posed: Record<string, number> = {};
      for (const joint of spec.joints) {
        joint.dofs.forEach((dof, k) => {
          posed[`${joint.name} ${dof.positive}`] = (placement.joints?.[joint.name]?.[k] ?? 0) + dof.bind.value;
        });
      }
      const lying = one.start.kind === "shoved" || LYING.includes(one.start.posture);
      // The body's muscle channels: one a joint's freedom.
      const channels = spec.joints.reduce((n, j) => n + j.dofs.length, 0);
      const state = {
        phase: "start" as "start" | "wait" | "run" | "rest" | "stood" | "over",
        since: 0,
        down: false,
        shoved: false,
        command: { activation: new Float64Array(channels), velocity: new Float64Array(channels) },
        run: null as object | null,
        end: null as Omit<TechniqueReading, "entry"> | null,
        entry: null as TechniqueReading["entry"],
      };
      const motor = motorAndGuardOf(partLookup, spec).motor;
      const body = commandedBody(built, world, { servoSeconds: .1, motor }, [(own, view, clock, afterPhysics) => {
        const fitted = motorAndGuardOf(partLookup, own.spec);
        const drive = poseDrive(own.muscles);
        const run: TechniqueRun = part.make(own, view, clock, fitted, part.defaults, afterPhysics);
        state.run = run.state;
        const command = state.command;
        const remember = (control: BodyControl) => {
          command.activation.set(control.muscles.activation);
          command.velocity.set(control.muscles.velocity);
        };
        const carry = (control: BodyControl) => {
          control.muscles.activation.set(command.activation);
          control.muscles.velocity.set(command.velocity);
        };
        const close = (end: CaseEnd, g: GroundReading | null) => {
          state.end = { end, seconds: state.phase === "run" ? clock.time - state.since : 0, position: g?.position ?? "between" };
        };
        return plainHandle("technique case", { state,
          wants: () => state.phase !== "over" && state.phase !== "stood" && (one.start.kind === "placed" || state.down),
          begin() {
            state.phase = "wait";
            state.since = clock.time;
            if (lying) {
              command.activation.fill(0);
              command.velocity.fill(0);
            } else drive(command, posed);
          },
          end() {
            if (state.phase === "run") {
              run.end();
              close("interrupted", view.ground);
              state.phase = "over";
            }
          },
          // The technique runs in the motor part, on the body as it is, as the game's ground skills do (`groundSkills`).
          think() {},
          interrupt() {},
          act(control) {
            const dt = own.dt;
            const g = view.ground;
            const senses = view.senses;
            if (!g) {
              carry(control);
              return;
            }
            if (state.phase === "rest") {
              // One that ended short: the body lies slack until it comes to rest, read there.
              control.muscles.activation.fill(0);
              control.muscles.velocity.fill(0);
              const still = g.settled && g.velocity.lengthSquared() < TECHNIQUE_LIMITS.still * TECHNIQUE_LIMITS.still;
              if (still || clock.time - state.since + dt / 2 >= TECHNIQUE_LIMITS.rest) {
                state.end = { ...state.end!, position: g.position };
                state.phase = "over";
              }
              return;
            }
            if (state.phase === "wait") {
              const side = part.starts[0]!;
              if (g.settled && run.admits(g, side)) {
                const speed = Math.sqrt(g.velocity.lengthSquared());
                state.entry = { position: g.raw, speed, spin: g.spin, waited: clock.time - state.since };
                state.phase = "run";
                state.since = clock.time;
                run.begin(side);
              } else {
                if (!lying) drive(control.muscles, posed); else carry(control);
                remember(control);
                if (clock.time - state.since + dt / 2 >= TECHNIQUE_LIMITS.admit) {
                  close("not entered", g);
                  state.phase = "over";
                }
                return;
              }
            }
            carry(control);
            let end: CaseEnd | null = run.step(g, senses, control, dt);
            if (!end && clock.time - state.since >= TECHNIQUE_LIMITS.run) {
              run.end();
              end = "timed-out";
            }
            remember(control);
            if (!end) return;
            close(end, g);
            const stands = part.edges.some((edge) => edge.to === "standing");
            state.phase = end !== "done" ? "rest" : stands ? "stood" : "over";
            state.since = clock.time;
          } });
      }]);
      scope.own(body);
      body.mind.drive(() => ({
        posture: guardPosture(spec),
        pushes: [],
        balance: {
          feet: feetOf(spec).map((foot) => foot.end.name),
          centre: null,
          height: supportHeight(body.commanded.view) - .03,
          heading: 0,
        },
      }));
      const root = built.segments.get("middleTrunk")!;
      const mass = [...built.segments.values()].reduce((sum, part) => sum + part.rigid.mass, 0);
      scope.own(world.beforeStep(() => {
        if (one.start.kind !== "shoved" || state.shoved || world.time < 1) return;
        state.shoved = true;
        const a = one.start.degrees * Math.PI / 180;
        root.body.applyImpulse(new Vector3(1.5 * mass * sin(a), 0, 1.5 * mass * cos(a)), root.pose.position);
      }));
      const result: BuiltTechnique = {
        world, body: built,
        get ended() { return state.phase === "over" || world.time >= TECHNIQUE_SECONDS; },
        afterStep() {
          if (state.shoved && body.commanded.view.down) state.down = true;
          if (state.phase === "stood") {
            if (body.commanded.view.down) {
              state.end = { ...state.end!, end: "fell" };
              state.phase = "over";
            }
            else if (world.time - state.since >= TECHNIQUE_LIMITS.stood) state.phase = "over";
          }
        },
        reading: () => ({
          ...state.end ?? { end: "not entered", seconds: 0, position: body.commanded.view.ground?.position ?? "between" },
          entry: state.entry,
        }),
        dispose: scope.dispose,
      };
      return result;
    });
  }

  /**
   * The technique world kind: built by `buildTechnique`, its one body traced, played by the world's
   * clock; it loads what its technique, its motor and its guards read.
   */
  const TECHNIQUE_WORLD: WorldKind<Extract<CaseWorld, { readonly kind: "technique" }>, BuiltTechnique> = {
    build: (world) => buildTechnique(world.technique, world.engine),
    loads: ({ technique: one }) => {
      const spec = techniqueSpec(one);
      const { treeData } = context.catalog;
      return {
        models: [one.model],
        keys: [
          ...TECHNIQUES[one.technique] ? treeData(TECHNIQUES[one.technique].defaults) : [],
          ...treeData(filledOf(partLookup, spec, "motor")),
          ...guardConfigs(partLookup, spec).flatMap(treeData),
        ],
      };
    },
    traced: (built) => [built.body],
    clock: (built) => built.world.time,
  };

  return { buildTechnique, TECHNIQUE_WORLD };
});

/** The registered world factory for this builder. */
export const techniqueWorld = (context: GameContext) => createTechnique(context).TECHNIQUE_WORLD;

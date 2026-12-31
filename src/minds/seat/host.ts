import type { BodyOptions, HostedBody } from "./hosted-body.ts";
import type { Body } from "../../control/body.ts";
import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import { clockOf } from "../../core/world/clock.ts";
import { SeatedBody, type PhysicalBody, type SeatedBodyParts } from "./physical-body.ts";
import type { World } from "../../core/world/world.ts";
import type { PartLookup } from "../../parts/lookup.ts";
import { embody, type Embodying } from "./embodiment.ts";
import type { BodyHost, MindHandle } from "../mind.ts";
import type { BodyNumbers } from "../mirror.ts";
import type { MindWiring } from "../catalog/controller.ts";
import { type OwnBody } from "../../core/bodies/own-body.ts";
import type { Senses } from "../../core/bodies/senses.ts";
import { isCommanding } from "../commanding-mind.ts";
import { createScriptedMind, type ScriptedMind, type SubMindMaker } from "../scripted-mind.ts";


/** The golden ratio's fraction, (sqrt 5 - 1) / 2: successive multiples of it fall evenly over [0, 1). */
const GOLDEN = (Math.sqrt(5) - 1) / 2;

/**
 * **The phase of the `order`th body a fight builds** (`MindWiring.phase`): `order` times the golden
 * ratio's fraction, less its whole part, so that any run of bodies built in order falls evenly over
 * the period.
 */
export function phaseOf(order: number): number {
  const turns = order * GOLDEN;
  return turns - Math.floor(turns);
}

/** A mind seated on a body: the mind's handle, and what the seated body is made from. */
interface Seating<M extends MindHandle> {
  readonly handle: M;
  readonly parts: SeatedBodyParts<Body | null>;
}

/**
 * Seats the mind `make` makes on `built` in `world`, given `given` (`Embodying`).
 * This is the one way a body takes a mind, in a fight or out of one, so a seated body is made
 * the same way for every mind. Who has the body is the mind's to say (`MindHandle.holder`), and
 * the body is a commanded one where the mind commands it through the command layers.
 */
function seatMind<M extends MindHandle>(
  built: BuiltBody, world: World, given: Embodying, make: (own: OwnBody, numbers: BodyNumbers) => M,
): Seating<M> {
  const { trusted, made, state, dispose } = embody(built, world, make, given);
  const commanded = isCommanding(made) ? made.mind.body : null;
  return { handle: made, parts: { built, trusted, world, holder: () => made.holder(), commanded, memory: state, dispose } };
}

/** A scripted body (`HostedBody`): a seated body, and the scripted Mind seated on it. */
class ScriptedBody extends SeatedBody<Body> implements HostedBody {
  readonly mind: ScriptedMind;

  constructor(parts: SeatedBodyParts<Body>, mind: ScriptedMind) {
    super(parts);
    this.mind = mind;
  }
}

/**
 * Builds a scripted body: `built` under a scripted Mind with the command layers `options` describe
 * and the sub-minds `subs` make, in rank order.
 */
export function commandedBody(built: BuiltBody, world: World, options: BodyOptions, subs: readonly SubMindMaker[] = []): HostedBody {
  const { senses, assist, contactIdentity, log, ...layers } = options;
  const given: Embodying = { senses, assist, contactIdentity, log };
  const { handle, parts } = seatMind(built, world, given, (own) => createScriptedMind(own, layers, clockOf(world), subs));
  const { mind } = handle;
  return new ScriptedBody({ ...parts, commanded: mind.body }, mind);
}

/** **A host of a body for its mind** (`bodyHost`): the host, the body its mind took through it, and how to dispose of that body. */
interface BodyHosting {
  readonly host: BodyHost;
  taken(): PhysicalBody;
  dispose(): void;
}

/**
 * A host for `built` in `world` as the fight wires it (`wiring`), its parts looked up in `parts`, its sheets written in
 * `log` and `answered` called with each answer (`Embodying`) where given, and the body its mind
 * took through it (`taken`), which the fight holds.
 */
export function bodyHost(
  built: BuiltBody,
  world: World,
  wiring: MindWiring,
  parts: PartLookup,
  { log, answered }: Pick<Embodying, "log" | "answered"> = {},
): BodyHosting {
  let physical: PhysicalBody | null = null;
  const given: Embodying = { senses: wiring.senses, assist: wiring.assist, contactIdentity: wiring.contactIdentity, log,
    ...(answered ? { answered } : {}) };
  const host: BodyHost = Object.freeze({
    spec: built.spec, clock: clockOf(world), parts, seed: wiring.seed ?? 0, phase: wiring.phase ?? 0, rules: wiring.rules,
    orders: (senses: Senses) => wiring.orders(senses), ...(wiring.experiment ? { experiment: wiring.experiment } : {}),
    take<M extends MindHandle>(make: (own: OwnBody, numbers: BodyNumbers) => M): M {
      if (physical) throw new Error("a mind takes its body once");
      const { handle, parts } = seatMind(built, world, given, make);
      physical = new SeatedBody(parts);
      return handle;
    },
  });
  return { host, dispose: () => physical?.dispose(), taken() {
    if (!physical) throw new Error("the mind took no body");
    return physical;
  } };
}

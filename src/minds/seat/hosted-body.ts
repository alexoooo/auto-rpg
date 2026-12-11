import type { Body, LayerOptions } from "../../control/body.ts";
import type { PhysicalBody } from "./physical-body.ts";
import type { Embodying } from "./embodiment.ts";
import type { ScriptedMind } from "../scripted-mind.ts";

/**
 * A body whose mind commands it through the command layers, as a fight or a screen holds it.
 * Its `commanded` is the body under those layers (a `Body`): it has the layers' view, and is the
 * one to hand a mind's skills, a skill or a script.
 */
export interface CommandedBody extends PhysicalBody {
  readonly commanded: Body;
}

/** Whether `body`'s mind commands it through the command layers (`PhysicalBody.commanded`). */
export function isCommandedBody(body: PhysicalBody): body is CommandedBody {
  return body.commanded !== null;
}

/**
 * A scripted body as the one who built it holds it (`commandedBody`): a commanded body, and its
 * scripted Mind, on which a driver is registered (`ScriptedMind.drive`).
 */
export interface HostedBody extends CommandedBody {
  readonly mind: ScriptedMind;
}

/**
 * **What a body built outside a fight under the command layers takes** (`commandedBody`): their
 * options and what a body is given beside its mind (`Embodying`: its senses, the clock alone
 * unless given; its assist's ceiling, `steadinessCeiling`, none unless given; its contact labels;
 * where its order sheets are written).
 */
export type BodyOptions = LayerOptions & Embodying;

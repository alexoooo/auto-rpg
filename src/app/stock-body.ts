import type { BodyOptions, HostedBody } from "../minds/seat/hosted-body.ts";
import type { BuiltBody } from "../core/bodies/build/build-body.ts";
import type { World } from "../core/world/world.ts";
import { stockMotor } from "./registration/stock-motor.ts";
import type { SubMindMaker } from "../minds/scripted-mind.ts";
import type { MotorMaker } from "../control/motor-part.ts";
import { commandedBody } from "../minds/seat/host.ts";

type StockBodyOptions = Omit<BodyOptions, "motor"> & { readonly motor?: MotorMaker | null };

/**
 * **`built` in `world` under the command layers**, built outside a fight (a test, a study, a task)
 * the one way a body takes a mind (`commandedBody`): the layers `options` make, handed over to the
 * sub-minds of `subs` in rank order where one wants the body (`createScriptedMind`), none unless given,
 * holding the reference pose until a driver is registered (`ScriptedMind.drive`, on `HostedBody.mind`).
 */
export function stockBody(built: BuiltBody, world: World, options: StockBodyOptions, subs: readonly SubMindMaker[] = []): HostedBody {
  return commandedBody(built, world, { ...options, motor: options.motor ?? stockMotor() }, subs);
}

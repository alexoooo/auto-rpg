import type { Hook } from "../../core/bodies/step-host.ts";
import type { SensedBody } from "../../minds/command/team.ts";
import type { GroundPoint } from "../../skills/framework/movement.ts";
import type { Duel } from "./duel.ts";
import { createScript, type OrderScript, type ScriptBody, type ScriptConfig, type ScriptRegistry } from "./order-script.ts";
import { type ArenaSeat as Side, otherSeat as otherSide } from "./seat.ts";

/** Where `side`'s body stands on the ground: its centre of mass. */
export function standsAt(duel: Duel, side: Side): GroundPoint {
  const { x, z } = duel.duelists[side].body.physical.centre;
  return { x, z };
}

/** `side`'s body as the other senses it. */
export const sensedAs = (duel: Duel, side: Side): SensedBody => ({
  id: side,
  at: standsAt(duel, side),
  fighting: !duel.eliminated(side),
  down: duel.duelists[side].body.down,
  life: duel.life(side),
});

/** `side`'s body as a script reads it. */
function bodyOf(duel: Duel, side: Side): ScriptBody {
  const { report } = duel.duelists[side].minded;
  // The menu is built at its first read and kept for the step's other readers.
  let menu: ScriptBody["menu"] | undefined;
  return {
    at: standsAt(duel, side),
    heading: report?.heading ?? null,
    kit: report?.kit ?? null,
    get actions() { return report?.actions ?? null; },
    get ended() { return report?.ended ?? null; },
    get menu() { return menu === undefined ? menu = report?.menu ?? null : menu; },
  };
}

/** **A side of a bout under a script** (`scripted`), until it is disposed of. */
export type Scripted = Pick<OrderScript, "state" | "status"> & { dispose(): void };

/**
 * `side` of `duel` ordered by a script of `config`: asked each step in the sensing phase, after the
 * senses and before every Mind, until the verdict, its orders given to the side (`Duel.order`), so
 * the bout's tape holds them and plays it again with no script.
 */
export function scripted(duel: Duel, side: Side, config: ScriptConfig, scripts: ScriptRegistry): Scripted {
  const script = createScript(scripts, config);
  const asking: Hook = duel.world.sense(() => {
    if (duel.verdict) return;
    const orders = script.orders({ time: duel.clock, body: bodyOf(duel, side), others: [sensedAs(duel, otherSide(side))] });
    if (orders) duel.order(side, orders);
  });
  return { state: script.state, get status() { return script.status; }, dispose() { asking.dispose(); } };
}

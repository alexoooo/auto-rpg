/**
 * **A strike's reading as a profile's trial** (`Trial`): one row, whether a drill's sparring wrote it
 * or a bout (`readFought`).
 */
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import { lifeFactor } from "../../combat/pool.ts";
import type { Rulebook } from "../../combat/rulebook.ts";
import { startCarried, struckNumbers, trialExit } from "../../skills/framework/profile/numbers.ts";
import { type Trial } from "../../skills/framework/profile/profile.ts";
import type { StrikeReading } from "./read.ts";

const round = (x: number): number => Number(x.toFixed(4));

/** **The bodies a strike's trial was between**: the striker's (`spec`) and the struck one's (`struck`). */
type Bodies = { readonly spec: BodySpec; readonly struck: BodySpec };

/**
 * **Where the trial `r` started**, the strike by a body of `spec` at one of `struck`: where the
 * striker sensed the target as it began (`StrikeReading.foeAt`, `foePhase`, `inWindow`, `aimHeight`), what each
 * carried (`startCarried`) and the body struck (`struckNumbers`); null where its start was not sensed or
 * its action never began.
 */
function trialStart(
  r: StrikeReading,
  { spec, struck }: Bodies,
): { readonly start: Trial["start"]; readonly began: number; readonly apart: number } | null {
  if (r.foePhase === null || r.foeAt === null || r.began === null) return null;
  const posture = r.foeAt.posture ?? "standing";
  const carried = startCarried(spec, struck);
  const start = {
    range: round(r.foeAt.apart),
    phase: r.foePhase,
    ...(posture === "standing" ? {} : { postures: { own: "standing", target: posture } }),
    ...(r.foeAt.velocity ? { velocity: r.foeAt.velocity.map(round) as [number, number] } : {}),
    ...(r.inWindow ? { window: r.inWindow.map(round) as [number, number] } : {}),
    ...(r.aimHeight === null ? {} : { height: round(r.aimHeight) }),
    ...(r.foeAt.carriages ? { carriages: r.foeAt.carriages } : {}),
    ...(carried ? { held: carried } : {}),
    struck: struckNumbers(struck),
  };
  return { start, began: r.began, apart: r.foeAt.apart };
}

/**
 * **The trial `r` was**, of a strike by a body of `spec` at one of `struck` under `rules`, from
 * where it started (`trialStart`; null where it has none): whether it landed, the life the rules
 * take from the target for what it dealt (`lifeFactor`), the damage the striker took, the seconds
 * its action ran, how long until its limb was back at its guard, whether it ended down, and where
 * it left the two (`trialExit`).
 */
export function strikeTrial(r: StrikeReading, { spec, struck, rules }: Bodies & { readonly rules: Rulebook }): Trial | null {
  const started = trialStart(r, { spec, struck });
  if (!started) return null;
  let dealt = 0;
  for (const [on, damage] of Object.entries(r.dealt)) dealt += damage * lifeFactor(rules, struck, on);
  return {
    start: started.start,
    done: r.outcome === "landed",
    dealt: round(dealt),
    taken: round(r.taken ?? 0),
    seconds: round((r.ended ?? r.seconds) - started.began),
    recovers: r.recovers === undefined || r.recovers === null ? null : round(r.recovers),
    down: r.down,
    ...(r.exit ? { exit: trialExit(r.exit, started.apart) } : {}),
  };
}

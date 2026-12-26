/**
 * **One trial of a lone body, built**: `{ evaluation, protocol, subject, condition }`, as `scripts/evaluate.mjs` names the first three
 * and a row it wrote gives the last. The trial is the one the evaluation plays, on the game's engine unless the protocol fixes one.
 */
import { EVALUATIONS, WORLD_BUILDERS } from "../src/app/node/evaluation.ts";
import { recordingKey } from "../src/core/world/recording.ts";
import { DEFAULT_ENGINE } from "../src/core/physics/engines.ts";
import { isRefused } from "../src/core/refusal.ts";
import { subjectOf } from "../scripts/evaluation-subjects.mjs";

const own = (of, name) => typeof name === "string" && Object.hasOwn(of, name) ? of[name] : null;

/** The world of the trial asked for and how long it lasts at most, s (`{ world, seconds }`), or why there is none (`{ refused }`). */
export function loneTrial({ evaluation, protocol, subject, condition }) {
  const asked = own(EVALUATIONS, evaluation);
  if (!asked) return { refused: `evaluation: one of ${Object.keys(EVALUATIONS).join(", ")}` };
  const cases = own(asked.protocols, protocol);
  if (!cases) return { refused: `protocol: one of ${Object.keys(asked.protocols).join(", ")}` };
  if (typeof subject !== "string") return { refused: "subject: its name, or its mind's JSON as text" };
  try {
    const key = recordingKey(condition);
    const known = cases.conditions.find((one) => recordingKey(one) === key);
    if (!known) return { refused: `condition: none of ${evaluation} ${protocol}'s, each as a row of it gives it` };
    const subjects = asked.subjects([subjectOf(subject)]);
    if (cases.arity !== 1 || subjects.length !== 1) return { refused: "a trial of one subject alone" };
    const [one] = subjects;
    const faults = cases.faults?.(one.value, known, one) ?? [];
    if (faults.length > 0) return { refused: `subject: ${faults.join("; ")}` };
    const world = cases.world([one.value], known, cases.engine ?? DEFAULT_ENGINE, [one]);
    if (isRefused(world)) return world;
    return world.kind === "lone" ? { world, seconds: cases.seconds } : { refused: `${evaluation} ${protocol} plays no lone body` };
  } catch (error) {
    return { refused: String(error?.message ?? error) };
  }
}

/** The `BuiltLone` of a trial's `world` (`loneTrial`). */
export async function builtLone(world) {
  const built = await WORLD_BUILDERS.lone.build(world);
  if (isRefused(built)) throw new Error(built.refused);
  return built;
}

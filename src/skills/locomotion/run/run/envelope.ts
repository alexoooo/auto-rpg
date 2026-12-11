import runMeasured from "../../../../../assets/skills/locomotion/run/run-envelope.json" with { type: "json" };
import { type BodySpec } from "../../../../core/bodies/spec/body.ts";
import type { WalkEnvelope } from "../../../../control/balance/walk-envelope.ts";
import { envelopeIn } from "../../shared/envelope-table.ts";

/**
 * The measured envelope of `spec`'s model walking by the walk and run (`src/skills/locomotion/run/run/run.ts`)
 * free to run: `assets/skills/locomotion/run/run-envelope.json`, each way's walks by the rule
 * (`research/skills/locomotion/walk/walk-envelope.mjs --legs run`), and its turns.
 */
export function runEnvelope(spec: BodySpec): WalkEnvelope {
  return envelopeIn(runMeasured, "run-envelope", spec, "the walk and run");
}

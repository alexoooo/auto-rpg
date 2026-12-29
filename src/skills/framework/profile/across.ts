/**
 * **A profile read for bodies other than those it measured**: a striker of another stature
 * (`acrossBodies`), and a body holding past what its trials carried (`carriedPast`).
 */
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import { remembered } from "../../../core/remembered.ts";
import type { ItemNumbers, Profile, Start } from "./profile.ts";
import { HELD_SPANS } from "./nearest.ts";
import { carriedNumbers } from "./numbers.ts";
import type { TableReading } from "./reading.ts";
import type { Gap } from "./source.ts";

/** The carried numbers, and the extent of a segment no trial carried at. */
const CARRIED_KEYS = ["mass", "reach"] as const;
const NONE_CARRIED = [0, 0] as const;

/** The least and most of each carried number `trials` record of one body, by segment; a trial carrying nothing there at none. */
type CarriedExtent = ReadonlyMap<string, Readonly<Record<keyof ItemNumbers, readonly [number, number]>>>;

/**
 * **What `trials` carried of the body `of`** (`CarriedExtent`): of each segment any of them records
 * holding, the least and the most of its mass and its reach. Found once a trial list and a body.
 */
const carriedExtent = remembered((trials: readonly { readonly start: Start }[]) => remembered((of: "own" | "target"): CarriedExtent => {
  const segments = new Set(trials.flatMap((trial) => Object.keys(trial.start.held?.[of] ?? {})));
  return new Map([...segments].sort().map((segment) => {
    const span = (key: keyof ItemNumbers): readonly [number, number] => {
      let least = Infinity;
      let most = -Infinity;
      for (const trial of trials) {
        const v = trial.start.held?.[of]?.[segment]?.[key] ?? 0;
        least = Math.min(least, v);
        most = Math.max(most, v);
      }
      return [least, most];
    };
    return [segment, { mass: span("mass"), reach: span("reach") }] as const;
  }));
}));

/**
 * **Where a body of `spec` carries past what `trials` carried**, as the body whose skill it is (`own`)
 * or the body struck (`target`): the first of `segments` (every one it or a trial holds at, where
 * none are given) whose mass or reach lies beyond the trials' by over half its span
 * (`HELD_SPANS`), as a gap (`Gap`) from the nearer end of what the trials carried; null where none
 * does, or there are no trials. A reading takes the trials begun nearest what each body holds
 * (`bodyNumbers`); past them it reads what nothing measured, and a body's own reading says it is
 * read past them (`ProfileReading.source`).
 */
export function carriedPast(
  trials: readonly { readonly start: Start }[],
  of: "own" | "target",
  spec: Pick<BodySpec, "front" | "held">,
  segments?: readonly string[],
): Gap | null {
  if (!trials.length) return null;
  const extent = carriedExtent(trials)(of);
  const mine = carriedNumbers(spec);
  for (const segment of segments ?? [...new Set([...extent.keys(), ...Object.keys(mine ?? {})])].sort()) for (const key of CARRIED_KEYS) {
    const now = mine?.[segment]?.[key] ?? 0;
    const [least, most] = extent.get(segment)?.[key] ?? NONE_CARRIED;
    if (now < least - HELD_SPANS[key] / 2 || now > most + HELD_SPANS[key] / 2) {
      const nearer = now < least ? least : most;
      return {
        number: `${key} held at ${segment}, ${key === "mass" ? "kg" : "m"}`,
        measured: nearer,
        asked: now,
        spans: Math.abs(now - nearer) / HELD_SPANS[key],
      };
    }
  }
  return null;
}

/**
 * **`reading` of `profile`, for a body of `striker`**: as it is where the profile was measured at
 * that body's stature, else read at ranges and window heights scaled by the two bodies' statures (`Measured.stature`,
 * `BodySpec.stature`), what the measured body did at as far for its height. One number of a body,
 * so a body measured on none is fought with by another's trials, coarsely.
 */
export function acrossBodies(profile: Profile, striker: BodySpec, reading: TableReading): TableReading {
  const from = profile.measured.stature;
  const to = striker.stature.value;
  if (!(to > 0) || from === to) return reading;
  const ratio = from / to;
  const at = <A extends { readonly range: number; readonly height?: number }>(asked: A): A =>
    ({ ...asked, range: asked.range * ratio, ...(asked.height === undefined ? {} : { height: asked.height * ratio }) });
  return {
    profile: reading.profile, stale: (now) => reading.stale(now),
    reach: (phase) => reading.reach(phase) / ratio,
    expect: (asked, struck) => reading.expect(at(asked), struck),
    rate: (asked, struck) => reading.rate(at(asked), struck),
    peak: (phase, struck) => reading.peak(phase, struck),
    fastest: (phase) => reading.fastest(phase),
    source: (struck) => reading.source(struck),
  };
}

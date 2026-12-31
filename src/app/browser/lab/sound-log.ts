import type { Vector3 } from "../../../core/math/vector.ts";
import { airOf, hearTouches, type Air } from "../../../game/audio/body-sounds.ts";
import { impactCue, soundsOf, substanceOf, type SoundCue } from "../../../game/audio/cues.ts";
import type { CommandedBody } from "../../../minds/seat/hosted-body.ts";
import type { BuiltBody, BuiltSegment } from "../../../core/bodies/build/build-body.ts";
import { contactMass } from "../../../core/bodies/build/contact-mass.ts";
import { isBodyModel, modelCharacter } from "../../../core/bodies/models.ts";
import { BARE, type Clothing } from "../../../game/appearance/garments.ts";
import { wornBy } from "../../../game/appearance/models.ts";
import type { World } from "../../../core/world/world.ts";
import { CATCH_UP_MS } from "../../../game/lab/player.ts";

/**
 * **What the lab's body sounded of**, kept against the mind's time (`BodyView.time`): the time a
 * scenario's readout gives for the frame shown, so the page plays what the frame it shows sounded
 * of, live or from the recording. A replay plays the same sounds again; a pause, a scrub and a
 * seek play nothing.
 *
 * A sound of step k is stamped with the time the body's mind saw at that step, which is the time
 * the frame recorded after step k shows (`history.ts`): the log and the recording agree.
 *
 * What is logged is what the world says (`logSounds`: the body's touches and its air, and the
 * touches of whatever other body a scenario puts beside it, `src/game/audio/body-sounds.ts`), and the
 * cue of the lab's one instrument that is no contact: the page's hand shoving the body
 * (`shoveSound`).
 */
export interface SoundLog {
  /** `cue` sounded at `time`, s. */
  note(time: number, cue: SoundCue): void;
  /** The body's air at `time` (`airOf`). */
  air(time: number, air: readonly Air[]): void;
  /**
   * What is heard as the time shown goes from `last` to `now`: the cues noted after `last`, and
   * after `now` less what one page frame plays (`CATCH_UP_MS`), up to `now`. None going back.
   */
  passed(last: number, now: number): readonly SoundCue[];
  /** The air at `time`; none if that step's is not held. */
  airAt(time: number): readonly Air[];
}

/** The cues a log holds, the latest: a numeric setting, many times what the longest recording sounds of. */
const CAPACITY = 1024;

/** A log for a world of step `dt`, s, holding the air of the last `seconds`. */
export function createSoundLog(dt: number, seconds: number): SoundLog {
  const cues: { readonly time: number; readonly cue: SoundCue }[] = [];
  const slots = Math.round(seconds / dt);
  // The air's ring: a step's slot is its step's number, and holds its time, so one rolled past reads as not held.
  const times = new Float64Array(slots).fill(NaN);
  const airs: (readonly Air[] | undefined)[] = new Array(slots);
  const slotOf = (time: number): number => ((Math.round(time / dt) % slots) + slots) % slots;
  return {
    note(time, cue) {
      cues.push({ time, cue });
      if (cues.length > CAPACITY) cues.shift();
    },
    air(time, air) {
      const slot = slotOf(time);
      times[slot] = time;
      airs[slot] = air;
    },
    passed(last, now) {
      const from = Math.max(last, now - CATCH_UP_MS / 1000);
      return cues.filter((entry) => entry.time > from && entry.time <= now).map((entry) => entry.cue);
    },
    airAt(time) {
      const slot = slotOf(time);
      return Math.abs(times[slot]! - time) < dt / 2 ? airs[slot]! : [];
    },
  };
}

/** What the lab's body is keyed by in a cue, and its air by. */
const LAB_BODY = "body";

/** What one of the lab's bodies is heard to wear: its model's own character's clothing, whatever the page shows it in. */
const wears = ({ spec: { model } }: BuiltBody): Clothing => isBodyModel(model) ? wornBy(modelCharacter(model)) : BARE;

/** What a body a scenario puts beside the lab's is keyed by. */
const LAB_OTHER = "other";

/** What `logSounds` makes: where an instrument's cue is logged, what logs another body's touches, and its end. */
interface SoundLogging {
  heard(cue: SoundCue | null): void;
  hears(built: BuiltBody): { dispose(): void };
  dispose(): void;
}

/**
 * Log what `body` sounds of in `world` into `log`: its touches (`hearTouches`) and, after every
 * step, its air (`airOf`), each at the time its mind saw at that step. `heard` logs a cue of an
 * instrument's at the same time; it is good before the solver steps and after. `hears` logs the
 * touches of another body in the world, with the body and with the ground, until what it returns
 * is disposed.
 */
export function logSounds(world: World, body: CommandedBody, log: SoundLog): SoundLogging {
  const heard = (cue: SoundCue | null): void => { if (cue) log.note(body.commanded.view.time, cue); };
  const own = { id: LAB_BODY, built: body.built, wears: wears(body.built) };
  const touches = hearTouches(world, [own], heard);
  const air = airOf(own);
  const airing = world.afterStep(() => log.air(body.commanded.view.time, air()));
  return { heard, hears: (built) => hearTouches(world, [{ id: LAB_OTHER, built, wears: wears(built) }], heard, [own]), dispose() {
    touches.dispose();
    airing.dispose();
  } };
}

/**
 * **A shove's sound**: the page's hand on `built` is an impulse and no contact, so it says its own
 * cue. The hand is flesh. Its energy is what the impulse J gives the mass m it meets, from rest:
 * J squared over 2 m, with m the body's at the point pushed, along the push (`contactMass`).
 */
export function shoveSound(built: BuiltBody): (segment: BuiltSegment, impulse: Vector3, at: Vector3) => SoundCue | null {
  const mass = contactMass(built);
  return (segment, impulse, at) => {
    mass.update();
    const kg = mass.along(segment, [at.x, at.y, at.z], [impulse.x, impulse.y, impulse.z]);
    const met = { energy: impulse.lengthSquared() / (2 * kg), kg };
    return impactCue(`${LAB_BODY}:hand`, soundsOf("flesh", substanceOf(built, segment)), met, at);
  };
}

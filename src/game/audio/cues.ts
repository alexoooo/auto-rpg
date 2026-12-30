import type { BuiltBody, BuiltSegment } from "../../core/bodies/build/build-body.ts";
import { woundedIn, type LandedBlow } from "../../combat/blows.ts";
import { carriedBy, type Substance } from "../../core/bodies/spec/body.ts";
import { exp, hypot, square } from "../../core/math/real.ts";

/**
 * What can be heard: a foot landing (`boot`, `paw` a bare one, `boneFoot`); a body landing, of flesh (`fall`) or of bone
 * (`boneFall`); a blow on flesh, bone, wood or metal; worn armour shaken; and what a blow takes off, of flesh (`gore`) or
 * of bone (`bones`).
 */
export type SoundKind =
  | "boot" | "paw" | "boneFoot" | "fall" | "boneFall" | "flesh" | "bone" | "wood" | "metal" | "armour" | "gore" | "bones";
export interface SoundPoint {
  x: number;
  z: number
}
/**
 * A sound to play: the pair it is of (`key`), what is heard, loudest first, how loud from 0 to 1, how much met, and where.
 */
export interface SoundCue {
  key: string;
  kinds: readonly SoundKind[];
  strength: number;
  /** The mass that met, kg: the two sides' in series, so the lighter one's or less. A heavier meeting sounds lower. */
  kg: number;
  point: SoundPoint
}
/** A meeting as a sound reads it: its energy, J, and the mass that met, kg (`SoundCue.kg`). */
export interface Meeting {
  readonly energy: number;
  readonly kg: number;
}
/**
 * How loud a touch is: its strength is the square root of its energy over `joules`, J, capped at 1,
 * and one weaker than `floor` makes no sound. `joules` is a hard fall's landing, which a club blow
 * passes, and `floor` between a sole laid down and the quietest footfall.
 */
const CUE = Object.freeze({ joules: 60, floor: .0125 });

/**
 * The air a body cuts: a thing is heard to swing while it moves past its body faster than `from`, m/s, over what a walk moves a
 * foot; and as loud as its speed's square, up to `full`, a hard blow.
 */
const SWISH = Object.freeze({ from: 6, full: 12 });

/**
 * The inbox's bounds, numeric settings that keep a fast simulation from flooding the audio clock: of
 * a pair's cues within `coalesce` ms of its first the loudest is heard, and one `stale` ms past its time is dropped
 * unplayed; at most `pending` pairs wait, and at most `most` play from one drain. Two bodies that meet touch in a dozen
 * places in half a second, and the ear hears the great ones: a sound of a pair covers any weaker one after it, by a
 * strength that fades with the time constant `shadow`, ms.
 */
export const INBOX = Object.freeze({ coalesce: 60, stale: 200, pending: 64, most: 12, shadow: 150 });

/**
 * Where a sound sits, set by ear: its pan is how far it is to
 * the listener's side over `panMetres`, held within `panMost` either way, and in the crypt its
 * gain falls to nothing at `reach`, m.
 */
const PLACEMENT = Object.freeze({ panMetres: 10, panMost: .85, reach: 18 });

/** What things are made of, softest first: the softer of two that meet is heard first. */
const SOFTNESS: readonly Substance[] = Object.freeze(["flesh", "bone", "wood", "metal", "stone"]);

/** The sound of `softer`, met by `harder`. Two stones never meet: nothing fixed meets something fixed. */
function soundOf(softer: Substance, harder: Substance): SoundKind {
  switch (softer) {
    case "flesh": return harder === "stone" ? "fall" : "flesh";
    case "bone": return harder === "stone" ? "boneFall" : "bone";
    case "wood":
    case "metal": return softer;
    case "stone": throw new Error("stone on stone makes no sound");
    default: {
      const never: never = softer;
      throw new Error(`no sound for a thing of ${String(never)}`);
    }
  }
}

/** What is heard as `a` meets `b`: the softer one, and the harder one with it where it is another thing, and not stone. */
export function soundsOf(a: Substance, b: Substance): readonly SoundKind[] {
  const [softer, harder] = SOFTNESS.indexOf(a) <= SOFTNESS.indexOf(b) ? [a, b] : [b, a];
  const first = soundOf(softer, harder);
  return harder === softer || harder === "flesh" || harder === "stone" ? [first] : [first, harder];
}

/**
 * What `segment` of `built` is made of: what it holds, if it holds anything (the two are one rigid
 * body, and sound as the item whichever of them met), and else what its body is made of.
 */
export function substanceOf(built: BuiltBody, segment: BuiltSegment): Substance {
  const [carried] = carriedBy(built.spec, segment.spec.name);
  const substance = carried ? carried.item.substance : built.spec.substance;
  if (!SOFTNESS.includes(substance)) throw new Error(`${carried ? carried.item.name : built.spec.model} does not say what it is made of`);
  return substance;
}

/**
 * The cue for `met`, heard as `kinds`, of the pair `key` at `point`: as loud as `CUE` makes it, and none for one too quiet
 * to hear.
 */
export function impactCue(key: string, kinds: readonly SoundKind[], met: Meeting, point: SoundPoint): SoundCue | null {
  const strength = Math.sqrt(Math.max(0, met.energy) / CUE.joules);
  if (!Number.isFinite(strength) || strength < CUE.floor) return null;
  return { key, kinds, strength: Math.min(1, strength), kg: met.kg, point: { x: point.x, z: point.z } };
}

/** How loud a thing whose fastest point moves past its body at `speed`, m/s, cuts the air, from 0 to 1 (`SWISH`). */
export function swishStrength(speed: number): number {
  return speed > SWISH.from ? Math.min(1, square(speed / SWISH.full)) : 0;
}

/**
 * The cues for what `blow` took off (`Wound.cut`), one for each side it took something off, as loud
 * as that side's share of the blow's energy makes it; `bodyOf` gives a fighter's body by its id. The
 * blow itself is a touch, and is heard as one (`hearTouches`); each of these is of a pair of its own,
 * so it plays beside it.
 */
export function debrisCues(blow: LandedBlow, bodyOf: (fighter: string) => BuiltBody): SoundCue[] {
  if (blow.kind === "load") return [];
  return woundedIn(blow).flatMap((side) => {
    if (!side.wound.cut.length) return [];
    const kinds: readonly SoundKind[] = bodyOf(side.fighter).spec.substance === "bone" ? ["bones"] : ["gore"];
    const met = { energy: side.share * blow.energy, kg: side.kg };
    const cue = impactCue(`${side.fighter}:debris`, kinds, met, { x: blow.point[0], z: blow.point[2] });
    return cue ? [cue] : [];
  });
}

/** A cue, and when it is to be heard, ms on the page's clock. */
export interface DueCue {
  readonly cue: SoundCue;
  readonly due: number;
}

/**
 * A bounded inbox of cues by when each is due: a fast simulation cannot flood the audio clock. Told of them `INBOX.coalesce` ms
 * ahead, it holds none past its time: the louder one that follows is known by then.
 */
export class CueInbox {
  /** Each pair's cues within `coalesce` of its first, whose time is `from`: the loudest of them. */
  private pending: { readonly from: number; loudest: DueCue }[] = [];
  /** The last sound each pair was heard to make: how strong, and when. */
  private readonly heard = new Map<string, { readonly strength: number; readonly at: number }>();
  add(cue: SoundCue, due: number): void {
    const near = this.pending.find(({ from, loudest }) => loudest.cue.key === cue.key && due - from <= INBOX.coalesce);
    if (near) {
      if (cue.strength > near.loudest.cue.strength) near.loudest = { cue, due };
      return;
    }
    if (this.pending.length >= INBOX.pending) this.pending.shift();
    this.pending.push({ from: due, loudest: { cue, due } });
  }
  /** The cues to play of those due by `until`, at `now`, the loudest first. */
  drain(now: number, until: number): DueCue[] {
    const ready = this.pending.filter(({ from }) => from <= until);
    this.pending = this.pending.filter(({ from }) => from > until);
    return ready.map(({ loudest }) => loudest).filter(({ cue, due }) => {
      if (now - due > INBOX.stale || this.covered(cue, due)) return false;
      this.heard.set(cue.key, { strength: cue.strength, at: due });
      return true;
    }).sort((a, b) => b.cue.strength - a.cue.strength).slice(0, INBOX.most);
  }
  clear(): void {
    this.pending = [];
    this.heard.clear();
  }
  /** Whether `cue`, due at `due`, is weaker than what is left of its pair's last sound (`INBOX.shadow`). */
  private covered(cue: SoundCue, due: number): boolean {
    const last = this.heard.get(cue.key);
    return last !== undefined && cue.strength < last.strength * exp((last.at - due) / INBOX.shadow);
  }
}

/** Who hears a sound: where they stand, the way they face, and whether they are in a dungeon. */
interface SoundListener {
  readonly listener: SoundPoint;
  readonly toward: SoundPoint;
  readonly dungeon: boolean;
}

/**
 * Where a sound at `point` is heard by a `listener` facing `toward` (`PLACEMENT`): its pan, how far
 * to the side it is over `panMetres`, held within `panMost`; and its gain, which in a `dungeon` falls
 * with distance to nothing at `reach`, and in an arena is whole.
 */
export function soundPlacement(point: SoundPoint, { listener, toward, dungeon }: SoundListener) {
  const dx = point.x - listener.x;
  const dz = point.z - listener.z;
  const length = hypot(toward.x, toward.z) || 1;
  return { pan: Math.max(-PLACEMENT.panMost, Math.min(PLACEMENT.panMost, (-dx * toward.z + dz * toward.x) / length / PLACEMENT.panMetres)),
    gain: dungeon ? square(Math.max(0, 1 - hypot(dx, dz) / PLACEMENT.reach)) : 1 };
}

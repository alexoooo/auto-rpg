import type { BodyView } from "../../control/body.ts";
import type { MovementRequest, GroundPoint } from "./movement.ts";
import { deepFreeze } from "../../core/state.ts";
import type { ActionAround, Readiness, Region, TargetRef, Window } from "./action.ts";
import type { ActionBinding, ExecutorBinding } from "./action-instances.ts";

/**
 * **An action a body has**, as its skills bind it: its name, its executor's kind (what the skill
 * is, named alike across minds: `straight-punch`, `club-swing`, `low-kick`) and the variation of it
 * it runs where the skill has variations, the limbs it may be asked with, and the regions it aims
 * at (none: it acts on the body itself, as a rise does).
 */
export interface KitEntry {
  readonly action: string;
  readonly kind: string;
  readonly variation?: string;
  readonly limbs: readonly string[];
  readonly regions: readonly Region[];
}

/** **The skill `action` of `kit` is by** (`KitEntry.kind`), null where the kit has no such action. */
export const skillOf = (kit: readonly KitEntry[], action: string): string | null =>
  kit.find((entry) => entry.action === action)?.kind ?? null;

/**
 * **A choice a body has now**: a skill it has (`KitEntry.kind`, what an order names) with one of its
 * limbs, at a foe's region (both null for a skill on the body itself), and whether it could start from where the body stands
 * (`Readiness`: ready; out of position, with the window; waiting; refused, with the reason); where
 * it names a window, where the body would stand to act (`spot`, `SpotFinder`, chosen afresh at each
 * read on the side the walk under way goes to), which a leader can walk it to. Out of position where no place
 * to stand has room, it is refused (`NO_PLACE`).
 */
export interface MenuEntry {
  readonly skill: string;
  readonly limb: string;
  readonly foe: string | null;
  readonly region: Region | null;
  readonly readiness: Readiness;
  readonly spot?: Spot;
}

/**
 * The refusal of a choice out of position with no place about its target the body has room to stand
 * at, clear of that body where it lies (`SpotFinder`).
 */
const NO_PLACE: Readiness = deepFreeze({ kind: "blocked", reason: "nowhere to stand for it has room" });

/** The target of an action on the body itself: none; its executor reads the body. */
const SELF: TargetRef = deepFreeze({ kind: "point", at: [0, 0, 0] });

/** Whether `a` and `b` are one region: the same mark, or the same segment. */
export const sameRegion = (a: Region | null, b: Region | null): boolean => a !== null && b !== null
  && (a.kind === "mark" ? b.kind === "mark" && a.mark === b.mark : b.kind === "segment" && a.segment === b.segment);

/**
 * Whether a choice offered at `offered` takes an order at `asked`: the same region, or any region
 * where it is offered at the mark `any` (a bite takes whatever its teeth meet, so an order at the
 * legs is one it can carry out).
 */
export const covers = (offered: Region | null, asked: Region | null): boolean =>
  offered !== null && asked !== null && (offered.kind === "mark" && offered.mark === "any" || sameRegion(offered, asked));

/**
 * **Whether `kit` offers `skill` with `limb` at `region`**: whether its menu holds a choice at a
 * foe that takes that order (`covers`), read from the kit alone.
 */
export const kitOffers = (kit: readonly KitEntry[], skill: string, limb: string, region: Region): boolean =>
  kit.some((entry) => entry.kind === skill && entry.limbs.includes(limb) && entry.regions.some((one) => covers(one, region)));

/**
 * **The choices a reader of the menu asks for**: of this skill, with this limb, at this foe, at a
 * region that takes an order at this one (`covers`), each where it is given. A menu asked so is the
 * whole menu with every other choice left out, and only what is asked for is read of the body.
 */
export interface MenuAsk {
  readonly skill?: string;
  readonly limb?: string;
  readonly foe?: string;
  readonly region?: Region;
}

/** Whether the choice of `skill` with `limb` at `foe`'s `region` is one `asked` asks for. */
const asksFor = (asked: MenuAsk, skill: string, limb: string, foe: string | null, region: Region | null): boolean =>
  (asked.skill === undefined || skill === asked.skill) && (asked.limb === undefined || limb === asked.limb)
  && (asked.foe === undefined || foe === asked.foe) && (asked.region === undefined || covers(region, asked.region));

/** The kit `actions` make with `executors`: each action with its executor's kind and variation, its limbs and its regions. */
export function kitOf(
  executors: readonly Pick<ExecutorBinding, "name" | "kind" | "variation">[],
  actions: readonly ActionBinding[],
): readonly KitEntry[] {
  const named = new Map(executors.map((one) => [one.name, one]));
  return deepFreeze(actions.map((action): KitEntry => {
    const executor = named.get(action.executor);
    if (executor === undefined) throw new Error(`action ${action.name} names no executor of the kit: ${action.executor}`);
    return { action: action.name, kind: executor.kind, ...executor.variation === undefined ? {} : { variation: executor.variation },
      limbs: [...action.effectors], regions: [...action.regions ?? []] };
  }));
}

/**
 * **The menu**: for each action of `kit`, each of its limbs, each foe `view` senses (in the fight,
 * of another side) and each region it aims at, or once for an action on the body itself, its skill
 * with that limb and target (once: of two actions by one skill, the first's), its readiness as
 * `readiness` reads it from `around`, and its spot as `spot` finds it (none held) on the side `going`,
 * the walk under way, goes to: a reader that wants a place to stay its choice holds it, and its walk
 * there keeps the side. Given `asked`, only the choices it asks for (`MenuAsk`).
 */
export function menuOf(kit: readonly KitEntry[], view: BodyView, around: ActionAround,
  readiness: (view: BodyView, action: string, effector: string, target: TargetRef, around: ActionAround) => Readiness, spot: SpotFinder,
  going: MovementRequest | null, asked: MenuAsk = {}): readonly MenuEntry[] {
  const foes = view.senses.others.filter((other) => !other.out && other.side !== view.senses.side);
  const entries: MenuEntry[] = [];
  const listed = (skill: string, limb: string, foe: string | null, region: Region | null): boolean =>
    entries.some((entry) => entry.skill === skill && entry.limb === limb && entry.foe === foe
      && JSON.stringify(entry.region) === JSON.stringify(region));
  for (const { action, kind: skill, limbs, regions } of kit) for (const limb of limbs) {
    if (regions.length === 0) {
      if (asksFor(asked, skill, limb, null, null) && !listed(skill, limb, null, null)) {
        entries.push({ skill, limb, foe: null, region: null, readiness: readiness(view, action, limb, SELF, around) });
      }
      continue;
    }
    for (const foe of foes) for (const region of regions) {
      if (!asksFor(asked, skill, limb, foe.id, region) || listed(skill, limb, foe.id, region)) continue;
      const ready = readiness(view, action, limb, { kind: "body", body: foe.id, region }, around);
      const place = ready.kind === "position" || ready.kind === "ready" && ready.window
        ? spot(view, ready.window!, around.heading, going)
        : null;
      if (ready.kind === "position" && !place) {
        entries.push({ skill, limb, foe: foe.id, region, readiness: NO_PLACE });
        continue;
      }
      entries.push({ skill, limb, foe: foe.id, region, readiness: ready, ...(place ? { spot: place } : {}) });
    }
  }
  return entries;
}

/** **Where a body stands**: its point on the ground (`x`, `z`) and the way it faces there (`face`, rad). */
export interface Footing {
  readonly x: number;
  readonly z: number;
  readonly face: number;
}

/**
 * **A spot**: where a walk ends (`Footing`); where the walk goes round a body, the way there
 * (`route`, its last point the spot) and that body (`by`, `MovementRequest`'s). The body stands
 * there within `near` m of it, set by what the spot is for (a window's, `windowNear`; a point's,
 * `ARRIVED`), facing within `facing` rad of its way where that is given. Where the spot moves with
 * a body, its `velocity` on the ground, m/s; and where what it is for may start moving, how fast (`Window.speed`), m/s.
 */
export interface Spot extends Footing {
  readonly route?: readonly GroundPoint[];
  readonly by?: string;
  readonly near: number;
  readonly facing?: number;
  readonly velocity?: GroundPoint;
  readonly speed?: number;
}

/**
 * **Where a body stands to act on `window`**, facing `heading` now: its middle, or beside a body
 * lying, with the way round it, on the side `going`, the walk under way, goes to; null where no
 * place about its target has room. The composition supplies it.
 */
export type SpotFinder = (view: BodyView, window: Window, heading: number, going: MovementRequest | null) => Spot | null;

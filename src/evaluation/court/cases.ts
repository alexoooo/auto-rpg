/**
 * **The court task's cases**: a striker with sword and buckler, minded by the subject, starts on
 * one of the obstacle court's spawns, `gap` apart from a Warrior with empty hands behind the
 * court's central column, which stands (`still`) or walks to and fro across the line between them
 * (`moving`). It is read until its first swing begins, which is its arrival in the swing's window,
 * or the protocol's seconds: when it arrived, how many steps any of its segments pushed on the
 * court's furniture, and how often it fell.
 */
import { LEVELS } from "../../game/arena/levels.ts";
import type { OrdersEntry } from "../../game/arena/duel.ts";
import { loadoutKey } from "../../core/bodies/items/carried.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { presetFitsModel } from "../../minds/catalog/controller.ts";
import type { BodyModel } from "../../core/bodies/models.ts";
import type { BuiltSegment } from "../../core/bodies/build/build-body.ts";

import { deepFreeze } from "../../core/state.ts";
import { PHYSICS_HZ } from "../../core/world/world.ts";
import { mindOf, seatBody, sideCharacters, type Cases, type Json, type Subject } from "../evaluation.ts";

import { FIGHT_ENTRY } from "../../minds/catalog/catalog.ts";
import { createDrillOpponents } from "../drill-opponents.ts";
import { type GameContext, mindFaultsOf, perContext } from "../../game/context.ts";
import { type ArenaSeat as Side, otherSeat as otherSide } from "../../game/arena/seat.ts";

/**
 * The protocol: the strikers' bodies (those with a strike to throw holding the buckler and the
 * sword: the man), the gaps, m, the sides they start on and the targets; how
 * long a case runs at most, s; how fast the moving target walks across the line, m/s, and how
 * long each way, s. A change here is a new protocol.
 */
const COURT = deepFreeze({
  models: ["man"] as BodyModel[],
  gaps: [4, 6],
  sides: ["left", "right"] as Side[],
  targets: ["still", "moving"] as ("still" | "moving")[],
  seconds: 15, pace: .4, leg: 3,
});

/** The striker's loadout. */
const LOADOUT = Object.freeze({ left: "buckler", right: "sword" } as const);

/** One case's conditions: the striker's body, the gap, m, the side it starts on, and whether its target stands or walks. */
export type CourtCondition = {
  readonly model: BodyModel;
  readonly gap: number;
  readonly side: Side;
  readonly target: "still" | "moving";
};

/** What a case came to: when the striker arrived (null, never), its steps pushing on the furniture, its falls, and the time read to, s. */
export type CourtReading = {
  readonly arrived: number | null;
  readonly contactSteps: number;
  readonly falls: number;
  readonly seconds: number;
};

export const createCourtCases = perContext((context: GameContext) => {
  const { controllers: CONTROLLERS } = context.catalog;
  const mindFaults = mindFaultsOf(context);
  const { MOVES, STANDS } = createDrillOpponents(context);

  /** Why `value` is no mind, or what keeps it from sword and buckler on `model` (`mindFaults`). */
  function faultsOf(value: Json, model: BodyModel, subject?: Subject): readonly string[] {
    const record = typeof value === "object" && value !== null && !Array.isArray(value);
    const kind = record ? (value as { kind?: unknown }).kind : undefined;
    if (typeof kind !== "string" || !Object.hasOwn(CONTROLLERS, kind)) {
      return [`no mind: a config names its kind (${Object.keys(CONTROLLERS).join(", ")})`];
    }
    if (!presetFitsModel(subject ?? {}, model))
      return [`named calibration allows ${subject?.models?.join(", ") || "no bodies"}; ${model} is unavailable`];
    const faults = mindFaults(mindOf(value), seatBody(model, LOADOUT, subject), { entry: FIGHT_ENTRY });
    return faults.map((fault) => `${model} carrying ${loadoutKey(LOADOUT)}: ${fault}`);
  }

  function courtCases(protocol: typeof COURT): Cases<CourtCondition, CourtReading> {
    const conditions: CourtCondition[] = [];
    for (const model of protocol.models) {
      for (const gap of protocol.gaps) {
        for (const side of protocol.sides) {
          for (const target of protocol.targets) conditions.push({ model, gap, side, target });
        }
      }
    }
    /** The moving target's orders: to and fro across the line, a leg at a time, each given at the step it begins. */
    const walks = (foe: Side): OrdersEntry[] => Array.from({ length: Math.ceil(protocol.seconds / protocol.leg) }, (_, k) => ({
      step: Math.round(k * protocol.leg * PHYSICS_HZ.value),
      side: foe,
      orders: { move: { kind: "direct", direction: { x: 0, z: (k % 2 ? -1 : 1) * protocol.pace } }, face: null },
    }));
    return {
      arity: 1,
      play: protocol,
      conditions,
      seconds: protocol.seconds,
      faults: (value, { model }, subject) => faultsOf(value, model, subject),
      world: ([mind], { model, gap, side, target }, engine, [seat]) => {
        const foe = otherSide(side);
        const models = { [side]: model, [foe]: "man" } as Record<Side, BodyModel>;
        return { kind: "bout", engine, tape: target === "moving" ? walks(foe) : [],
          recipe: {
            level: "obstacle-court",
            ...models,
            gap,
            capSeconds: protocol.seconds + 1,
            recoverySeconds: null,
            // A task, not a fight: the target throws nothing, so the bout asks no attack of either
            // side (`EntryRule`); the subject's own is asked in `faultsOf`.
            entry: [],
            ...sideCharacters(models, { [side]: seat }),
            loadouts: { [side]: LOADOUT, [foe]: { left: "empty", right: "empty" } } as Record<Side, typeof LOADOUT>,
            minds: { [side]: mindOf(mind), [foe]: target === "moving" ? MOVES : STANDS } as Record<Side, MindConfig>,
          } };
      },
      read({ world, duel, colliders }, { side }) {
        const furniture = new Set(LEVELS["obstacle-court"].furniture.map(({ solid }) => colliders.get(solid.name)));
        const striker = duel.duelists[side];
        const skills = striker.minded.skills;
        if (!skills) throw new Error("the striker runs no skills");
        let arrived: number | null = null;
        let contactSteps = 0;
        let falls = 0;
        let down = false;
        /** Whether `segment` pushes on a piece of the court's furniture this step. */
        const pushesFurniture = (segment: BuiltSegment) => world.physics.contactsOf(segment.body)
          .some((touch) => touch.fixed !== null && furniture.has(touch.fixed) && touch.impulse > 0);
        return {
          afterStep() {
            if (skills.report.actions.length > 0) arrived = world.time;
            if ([...striker.built.segments.values()].some(pushesFurniture)) contactSteps++;
            if (striker.body.down && !down) falls++;
            down = striker.body.down;
          },
          get ended() { return arrived !== null || world.time >= protocol.seconds || duel.verdict !== null; },
          reading: () => ({ arrived, contactSteps, falls, seconds: world.time }),
        };
      },
    };
  }

  /** Every protocol the court task may be played on, by name. */
  const COURT_CASES: Readonly<Record<string, Cases<CourtCondition, CourtReading>>> = Object.freeze({ standard: courtCases(COURT) });

  return { COURT_CASES };
});

/**
 * **The unseen report's cases**: a mind on a character with a loadout no mind is rated on, against
 * Option Mind with sword and buckler on the same character, on each side.
 */
import { allLoadouts, loadoutKey, type Loadout } from "../../core/bodies/items/held.ts";
import { presetFitsModel } from "../../minds/catalog/controller.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { BODY_MODELS, characterSkills, modelHolds, type BodyModel } from "../../core/bodies/models.ts";

import { readBout, type BoutReading } from "../contest.ts";
import { mindOf, sideCharacters, type Cases, type Json, type Reader } from "../evaluation.ts";
import { TOURNAMENT } from "../tournament/cases.ts";

import { FIGHT_ENTRY } from "../../minds/catalog/catalog.ts";
import { type GameContext, perContext } from "../../game/arena/context.ts";
import { type ArenaSeat as Side, otherSeat as otherSide } from "../../game/arena/seat.ts";

/** The opponent: Option Mind with sword and buckler, the sword-and-buckler reference. */
const OPPONENT = Object.freeze({ mind: "option-base", loadout: TOURNAMENT.loadouts.find((loadout) => loadoutKey(loadout) === "buckler,sword")! });

/** A case's condition: the character both play, the subject's loadout, the gap, m, and the subject's side. */
export type UnseenCondition = { readonly model: BodyModel; readonly loadout: Loadout; readonly gap: number; readonly side: Side };

/** A bout as the subject played it: the bout's reading and the subject's side. */
export type UnseenReading = BoutReading & { readonly side: Side };

const standardCases = perContext((context: GameContext): Cases<UnseenCondition, UnseenReading> => {
  const { modelRefusal } = context;
  const { controllers: CONTROLLERS, minds: MINDS } = context.catalog;
  const rated = new Set(TOURNAMENT.loadouts.map(loadoutKey)), loadouts: Loadout[] = [];
  for (const loadout of allLoadouts()) if (!rated.has(loadoutKey(loadout))) loadouts.push(loadout);
  const play = Object.freeze({ ...TOURNAMENT, loadouts: Object.freeze(loadouts), opponent: OPPONENT });

  /** Whether `value` names a mind's kind. */
  const isMind = (value: Json): boolean => typeof value === "object" && value !== null && !Array.isArray(value)
    && typeof (value as { kind?: unknown }).kind === "string" && Object.hasOwn(CONTROLLERS, (value as { kind: string }).kind);

  return {
    arity: 1,
    play: play as unknown as Json,
    conditions: BODY_MODELS.flatMap((model) => play.loadouts.flatMap((loadout) => play.gaps.flatMap((gap) =>
      (["left", "right"] as const).map((side) => ({ model, loadout, gap, side }))))),
    seconds: play.capSeconds,
    faults: (value, { model, loadout }, subject) => {
      if (!isMind(value)) return ["no mind"];
      if (subject && !presetFitsModel(subject, model)) return [`named calibration does not allow ${model}`];
      if (!modelHolds(model) && (loadout.left !== "empty" || loadout.right !== "empty")) return [`${model} holds nothing`];
      const refused = modelRefusal({ model, loadout, attributes: subject?.character, skills: characterSkills(model, subject?.variations) }, mindOf(value), FIGHT_ENTRY),
        opposed = modelRefusal({ model, loadout: OPPONENT.loadout, attributes: MINDS[OPPONENT.mind].character }, MINDS[OPPONENT.mind].config, FIGHT_ENTRY);
      if (refused !== null) return [`the mind cannot play ${model} carrying ${loadoutKey(loadout)}: ${refused}`];
      if (opposed !== null) return [`the opponent cannot play ${model}: ${opposed}`];
      return [];
    },
    world: ([mind], { model, loadout, gap, side }, engine, [seat]) => ({
      kind: "bout", engine, tape: [], recipe: {
        level: play.level, left: model, right: model, gap,
        loadouts: { [side]: loadout, [otherSide(side)]: OPPONENT.loadout } as Record<Side, Loadout>,
        minds: { [side]: mindOf(mind), [otherSide(side)]: MINDS[OPPONENT.mind].config } as Record<Side, MindConfig>,
        capSeconds: play.capSeconds,
        ...sideCharacters({ left: model, right: model }, { [side]: seat, [otherSide(side)]: MINDS[OPPONENT.mind] }),
      },
    }),
    read: (built, { side }): Reader<UnseenReading> => {
      const bout = readBout(built);
      return { afterStep: () => bout.afterStep(), get ended() { return bout.ended; }, reading: () => ({ ...bout.reading(), side }) };
    },
  };
});

/** Listing the evaluations needs only the protocol name. Enumerate the cases when the protocol is read. */
export const createUnseenCases = (context: GameContext) => ({
  UNSEEN_CASES: Object.freeze({ get standard() { return standardCases(context); } }),
});

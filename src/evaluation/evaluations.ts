import { defineEvaluation, variedSubjects, type Evaluation } from "./evaluation.ts";
import { createBackStepIndex } from "./back-step/index.ts";
import { createBaselineIndex } from "./baseline/index.ts";
import { createCourtIndex } from "./court/index.ts";
import { createCrowdIndex } from "./crowd/index.ts";
import { createCoverIndex } from "./cover/index.ts";
import { createCryptClearIndex } from "./crypt-clear/index.ts";
import { createLocomotionIndex } from "./locomotion/index.ts";
import { createTravelIndex } from "./travel/index.ts";
import { createMatchIndex } from "./match/index.ts";
import { createRiseIndex } from "./rise/index.ts";
import { createScorecardIndex } from "./scorecard/index.ts";
import { createRisingTargetIndex } from "./rising-target/index.ts";
import { createStandIndex } from "./stand/index.ts";
import { createStrikeIndex } from "./strike/index.ts";
import { createTournamentIndex } from "./tournament/index.ts";
import { createUnseenIndex } from "./unseen/index.ts";
import { createWayUpIndex } from "./way-up/index.ts";
import { type GameContext, perContext } from "../game/context.ts";

export const createEvaluations = perContext((context: GameContext) => {
  const { BASELINE } = createBaselineIndex(context);
  const { COURT } = createCourtIndex(context);
  const { CROWD } = createCrowdIndex(context);
  const { COVER } = createCoverIndex(context);
  const { BACK_STEP } = createBackStepIndex(context);
  const { CRYPT_CLEAR } = createCryptClearIndex(context);
  const { LOCOMOTION } = createLocomotionIndex(context);
  const { TRAVEL_DRILL } = createTravelIndex(context);
  const { MATCH } = createMatchIndex(context);
  const { RISE } = createRiseIndex(context);
  const { SCORECARD } = createScorecardIndex(context);
  const { RISING_TARGET } = createRisingTargetIndex(context);
  const { STAND } = createStandIndex(context);
  const { STRIKE } = createStrikeIndex(context);
  const { TOURNAMENT } = createTournamentIndex(context);
  const { UNSEEN } = createUnseenIndex(context);
  const { WAY_UP } = createWayUpIndex(context);

  /**
   * **Every evaluation**, by its id: the one catalogue, its protocols the case modules a worker
   * plays, its subjects' variations chosen by name (`variedSubjects`).
   */
  const EVALUATIONS: Readonly<Record<string, Evaluation>> = Object.freeze(Object.fromEntries(Object.entries({
    baseline: defineEvaluation(BASELINE),
    match: defineEvaluation(MATCH),
    tournament: defineEvaluation(TOURNAMENT),
    scorecard: defineEvaluation(SCORECARD),
    unseen: defineEvaluation(UNSEEN),
    "rising-target": defineEvaluation(RISING_TARGET),
    court: defineEvaluation(COURT),
    crowd: defineEvaluation(CROWD),
    "crypt-clear": defineEvaluation(CRYPT_CLEAR),
    strike: defineEvaluation(STRIKE),
    cover: defineEvaluation(COVER),
    "back-step": defineEvaluation(BACK_STEP),
    stand: defineEvaluation(STAND),
    locomotion: defineEvaluation(LOCOMOTION),
    travel: defineEvaluation(TRAVEL_DRILL),
    rise: defineEvaluation(RISE),
    "way-up": defineEvaluation(WAY_UP),
  }).map(([id, evaluation]) => [id, variedSubjects(evaluation, context.catalog.skills)])));

  return { EVALUATIONS };
});

import { CONTEXT } from "./context.ts";
import { createFighterLinks } from "../../game/fighter-link.ts";
import { createMatchup } from "../../game/arena/matchup.ts";
import { createLabScenarios } from "../../game/lab/scenarios.ts";

/** Node setup and configuration links. */
export const { controlCharacter, controlsFor, defaultControl, chosenFighter, readFighter, writeFighter } = createFighterLinks(CONTEXT);
export const { recipeOf } = createMatchup(CONTEXT);
export const { LAB_MIND, labAddress } = createLabScenarios(CONTEXT);

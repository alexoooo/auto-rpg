import { CONTEXT } from "./context.ts";
import { createFighterLinks } from "../../game/fighter-link.ts";
import { createMatchup } from "../../game/arena/matchup.ts";
import { createLabScenarios } from "../../game/lab/scenarios.ts";
import { mindLinks } from "../../minds/catalog/config-link.ts";

/** Browser setup and configuration links. */
export const { mindFaults, writeMind, readMind } = mindLinks(CONTEXT.catalog);
export const {
  CONTROLS, controlCharacter, controlsFor, defaultControl, chosenFighter, readFighter, writeFighter, controllerLabel,
} = createFighterLinks(CONTEXT);
export const { readFighters, recipeOf } = createMatchup(CONTEXT);
export const { LAB_MIND, LAB_WALKER, scenarioMind, labPresets, labMind, labWithMind, labAddress, labHref } = createLabScenarios(CONTEXT);

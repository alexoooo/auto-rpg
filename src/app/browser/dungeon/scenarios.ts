import { isRefused, type Refused } from "../../../core/refusal.ts";
import { modelCharacter } from "../../../core/bodies/models.ts";
import { generateCryptDungeon } from "../../../game/dungeon/crypt-dungeon.ts";
import type { CryptRoomPlan } from "../../../game/dungeon/crypt-plan.ts";
import { ENCOUNTER_MODELS } from "../../../game/dungeon/encounters.ts";
import type { DungeonBattle, DungeonMap } from "../../../game/dungeon/map.ts";
import { REFERENCE_BATTLE, REFERENCE_ZOOM, referenceChamber } from "../../../game/dungeon/reference.ts";
import { generateRobbedCrypt, ROBBED_BATTLE, type LayoutName } from "../../../game/dungeon/robbed/robbed-crypt.ts";
import { runMap } from "../../../game/dungeon/run.ts";

/** What a level asks of the party, and the characters that wait in it. Levels that share one share their setup's edits. */
export interface Terms {
  readonly battle: DungeonBattle | null;
  readonly waiting: readonly string[];
}
const EXPEDITION: Terms = Object.freeze({ battle: null, waiting: Object.freeze(ENCOUNTER_MODELS.map(modelCharacter)) });

/** A level made: its map, and the plan its look is set out from where it is a crypt of the kit's pieces. */
interface MadeLevel {
  readonly map: DungeonMap;
  readonly plan: CryptRoomPlan | null;
}

/**
 * What a person chooses of a level that can be laid out in one style or another: which, how many lie in it as dead and get up, and
 * whether one walks through those who fall (`DungeonMap.passable`).
 */
export interface LevelChoices {
  readonly layout: LayoutName;
  readonly dead: number;
  readonly passable: boolean;
}

/** **A level the start panel offers** (`SCENARIOS`). */
interface Scenario {
  readonly terms: Terms;
  /** Whether it is dressed as a crypt (`dressReference`), in place of the generated level's stone. */
  readonly crypt: boolean;
  /** Whether it can be laid out in one style or another (`LAYOUTS`). */
  readonly layouts: boolean;
  /** Its opening vertical half-span, m, set by eye: one that is not fitted whole is followed at the scale of a room. */
  readonly zoom: number;
  make(seed: number, choices: LevelChoices): MadeLevel | Refused;
}

const planned = (plan: CryptRoomPlan | Refused): MadeLevel | Refused => isRefused(plan) ? plan : { map: plan.map, plan };

/** **Every level**, by the name its address and the start panel give it. */
export const SCENARIOS = Object.freeze({
  generated: {
    terms: EXPEDITION, crypt: false, layouts: false, zoom: 10,
    make(seed) {
      const map = runMap({ seed });
      return isRefused(map) ? map : { map, plan: null };
    },
  },
  reference: {
    terms: Object.freeze({ battle: REFERENCE_BATTLE, waiting: [modelCharacter("skeleton")] }), crypt: true, layouts: false,
    zoom: REFERENCE_ZOOM, make: (seed) => ({ map: referenceChamber(seed), plan: null }),
  },
  "random-crypt": { terms: EXPEDITION, crypt: true, layouts: false, zoom: 5.2, make: (seed) => planned(generateCryptDungeon(seed)) },
  "robbed-crypt": {
    terms: Object.freeze({ battle: ROBBED_BATTLE, waiting: ["bandit", modelCharacter("skeleton")] }), crypt: true, layouts: true,
    zoom: 5.2, make: (seed, { layout, dead, passable }) => planned(generateRobbedCrypt(seed, layout, dead, passable)),
  },
} satisfies Record<string, Scenario>);
export type DungeonScenario = keyof typeof SCENARIOS;

/** The level `text` names, or null. */
export const scenarioNamed = (text: string | null): DungeonScenario | null =>
  text !== null && Object.hasOwn(SCENARIOS, text) ? text as DungeonScenario : null;

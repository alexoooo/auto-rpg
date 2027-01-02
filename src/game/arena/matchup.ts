import { characterNamed, type BodyModel } from "../../core/bodies/models.ts";
import { EMPTY_LOADOUT } from "../../core/bodies/items/carried.ts";
import type { GameContext } from "../context.ts";
import { characterLoadout } from "../model-loadouts.ts";
import {
  createFighterLinks, fighterSearch, linkedCharacter, namesFighter, type FighterStart, type LinkedFighter,
} from "../fighter-link.ts";
import { duelOf, SIDES, type DuelRecipe } from "./duel.ts";
import { gapFits, LEVELS, type ArenaLevel } from "./levels.ts";
import { BLOW_READINGS, CUT_READINGS, rulebook, type BlowReading, type CutReading } from "../../combat/rulebook.ts";
import { bySeat, type ArenaSeat as Side } from "./seat.ts";

/** A link chooses a named stage; malformed UI input starts on the open stage. */
export function readLevel(search: string): ArenaLevel {
  const level = new URLSearchParams(search).get("level") ?? "open";
  return Object.hasOwn(LEVELS, level) ? level as ArenaLevel : "open";
}

/** Each side's character, by name (`CHARACTERS`). */
export type Matchup = Readonly<Record<Side, string>>;

/** The body each side's character is built on. */
export const matchupModels = (matchup: Matchup): Readonly<Record<Side, BodyModel>> => bySeat((side) => characterNamed(matchup[side]).model);

/** What a side is where its address says nothing: a Warrior with empty hands. One it names holds its character's own. */
export const ARENA_START: FighterStart = Object.freeze({ character: "warrior",
  loadout: (character: string, named: boolean) => named ? characterLoadout(character) : EMPTY_LOADOUT });

/** Whether an address names a side's fighter, and so a bout and not the setup alone. */
export const namesBout = (query: URLSearchParams): boolean => SIDES.some((side) => namesFighter(query, side));

/** The matchup an address names; a side it does not name, or names wrongly, is `ARENA_START`'s. */
export function readMatchup(search: string): Matchup {
  const query = new URLSearchParams(search);
  return bySeat((side) => linkedCharacter(query, side, ARENA_START.character));
}

/** The arena link's parameter for the side a person fights: `&you=left` or `&you=right`. */
const YOU_PARAM = "you";

/** The side an address says the person fights; null, nobody, for anything else. */
export function readYou(search: string): Side | null {
  const you = new URLSearchParams(search).get(YOU_PARAM);
  return you === "left" || you === "right" ? you : null;
}

/** `search` with the side the person fights set to `you`, or with none. */
export function youSearch(search: string, you: Side | null): string {
  const query = new URLSearchParams(search);
  if (you) query.set(YOU_PARAM, you); else query.delete(YOU_PARAM);
  return fighterSearch(query);
}

/** The cap, s, a link may ask for (`DuelRecipe.capSeconds`): from a second to ten minutes. */
const CAP_RANGE = [1, 600] as const;

/** The number an address gives `key`, if it is one from `least` to `most`; undefined for anything else. */
function readWithin(search: string, key: string, [least, most]: readonly [number, number]): number | undefined {
  const text = new URLSearchParams(search).get(key);
  const value = text === null || text.trim() === "" ? NaN : Number(text);
  return Number.isFinite(value) && value >= least && value <= most ? value : undefined;
}

/**
 * How far apart an address stands the two on `level`, m: `&gap=` where the level lets them
 * (`gapFits`); undefined, and the level's own, for anything else.
 */
export function readGap(search: string, level: ArenaLevel): number | undefined {
  const gap = readWithin(search, "gap", [-Infinity, Infinity]);
  return gap !== undefined && gapFits(level, gap) ? gap : undefined;
}

/** How long an address lets the bout run, s: `&cap=`; undefined, and the bout's own, for anything else. */
const readCap = (search: string): number | undefined => readWithin(search, "cap", CAP_RANGE);

/** The bout's seed: `&seed=`, a 32-bit word; undefined, and 0, for anything else. */
function readSeed(search: string): number | undefined {
  const seed = readWithin(search, "seed", [0, 0xffffffff]);
  return seed !== undefined && Number.isInteger(seed) ? seed : undefined;
}

/** What an address says a blow with a carried item is read from: `&reads=`; the rules' own for anything else. */
export function readReads(search: string): BlowReading {
  const reads = new URLSearchParams(search).get("reads");
  return BLOW_READINGS.find((one) => one === reads) ?? rulebook("arena").reads;
}

/** What an address says a cut does to a limb's use: `&cuts=`; the rules' own for anything else. */
export function readCuts(search: string): CutReading {
  const cuts = new URLSearchParams(search).get("cuts");
  return CUT_READINGS.find((one) => one === cuts) ?? rulebook("arena").cuts;
}

/** Bind the reading of an Arena address to one immutable application context. */
export function createMatchup(context: GameContext) {
  const { chosenFighter, readFighter } = createFighterLinks(context);

  /** The two fighters `search` carries, faults and all: a mind with one is refused where it is built, never replaced. */
  function readFighters(search: string): Readonly<Record<Side, LinkedFighter>> {
    const query = new URLSearchParams(search);
    return bySeat((side) => readFighter(query, side, ARENA_START));
  }

  /** The bout `search` asks for on `level`. */
  function recipeOf(search: string, level: ArenaLevel): DuelRecipe {
    const linked = readFighters(search);
    const gap = readGap(search, level);
    const capSeconds = readCap(search);
    const seed = readSeed(search);
    const own = rulebook("arena");
    const reads = readReads(search);
    const cuts = readCuts(search);
    const rules = { ...reads === own.reads ? {} : { reads }, ...cuts === own.cuts ? {} : { cuts } };
    return duelOf(bySeat((side) => chosenFighter(linked[side])), {
      level, ...gap === undefined ? {} : { gap }, ...capSeconds === undefined ? {} : { capSeconds },
      ...seed === undefined ? {} : { seed }, ...Object.keys(rules).length ? { rules } : {},
    });
  }
  return { readFighters, recipeOf };
}

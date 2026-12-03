/**
 * **The hub's record** (`hub/log.jsonl`, written by `hub/server.mjs`): the facts of the ratings
 * workflow, one JSON line each, and what is worked out from them. Anyone's hub appends to it and
 * Git merges two people's lines by keeping both (`merge=union`), so each line is a whole fact and
 * nothing here reads their order:
 * - `tried`: a fighter proposed and played against `games`' opponents, `[won, drawn, lost]` each,
 *   or `refused` by the game;
 * - `compute`: a reading of a fighter's compute by `method`, its CPU time a second of a bout of it
 *   against itself over that of the no-op mind's on the same body, on the same machine; `noop`,
 *   the no-op's there, ms a second of the bout, each side's share.
 * Ratings, their history and the frontier are fitted from every bout; the hub page and the Arena
 * read them the same way.
 */
import { bradleyTerry } from "../evaluation/rating.ts";
import { characterNamed, modelCharacter, modelHolding, type BodyModel } from "../core/bodies/models.ts";
import type { Loadout } from "../core/bodies/items/held.ts";
import { MINDS, skillsFor } from "./catalog.ts";

/** What a fighter is made of: its mind a preset's id (`MINDS`), its loadout `[left, right]`. */
export interface Configuration {
  readonly body: string;
  readonly physique: Readonly<Record<string, number>>;
  readonly attributes: Readonly<Record<string, number>>;
  readonly loadout: readonly string[];
  readonly skills: readonly string[];
  readonly mind: string;
}

export interface Tried {
  readonly type: "tried";
  readonly at: string;
  readonly by: string;
  readonly commit: string;
  readonly fighter: string;
  readonly configuration: Configuration;
  readonly games?: Readonly<Record<string, readonly [number, number, number]>>;
  readonly refused?: string;
}

export interface ComputeReading {
  readonly type: "compute";
  readonly at: string;
  readonly fighter: string;
  readonly compute: number;
  readonly noop?: number;
  readonly method: string;
}

export type HubEvent = Tried | ComputeReading;

/** How compute is read now (`hub/play.mjs`): only readings by it count. */
export const COMPUTE_METHOD = "mirror-over-noop";

/** The record's facts from its text. */
export function readRecord(text: string): HubEvent[] {
  return text.split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line) as HubEvent);
}

const played = (events: readonly HubEvent[]): Tried[] => events.filter((e): e is Tried => e.type === "tried" && e.games !== undefined);

/** Every fighter played, by id, and every bout between two of them. */
export function pool(events: readonly HubEvent[]) {
  const fighters = new Map<string, Configuration>(), games: { a: string; b: string; won: number; drawn: number; lost: number }[] = [];
  for (const tried of played(events)) {
    fighters.set(tried.fighter, tried.configuration);
    for (const [opponent, [won, drawn, lost]] of Object.entries(tried.games!)) games.push({ a: tried.fighter, b: opponent, won, drawn, lost });
  }
  return { fighters, games };
}

/** Each fighter's rating, fitted to every bout (`bradleyTerry`, mean 1000), by id. */
export function ratingsOf(events: readonly HubEvent[]): Map<string, number> {
  const { fighters, games } = pool(events), names = [...fighters.keys()], index = new Map(names.map((name, i) => [name, i]));
  const scored = games.flatMap((g) => ([[1, g.won], [0.5, g.drawn], [0, g.lost]] as const)
    .flatMap(([score, count]) => Array.from({ length: count }, () => ({ i: index.get(g.a)!, j: index.get(g.b)!, score }))));
  const elos = names.length ? bradleyTerry(names.length, scored, { mean: 1000 }) : [];
  return new Map(names.map((name, i) => [name, Math.round(elos[i]!)]));
}

/**
 * The ratings over time: after each fighter played, its rating and its opponents', as every bout to
 * then fits them; and at the last play, every fighter's whose rating moved since its own last point,
 * so each fighter's last point is its rating now (`ratingsOf`).
 */
export function ratingHistory(events: readonly HubEvent[]): { fighter: string; at: string; elo: number }[] {
  const tries = played(events).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)), points = [], last = new Map<string, number>();
  for (let k = 0; k < tries.length; k++) {
    const tried = tries[k]!, elos = ratingsOf(tries.slice(0, k + 1));
    for (const fighter of [tried.fighter, ...Object.keys(tried.games!)]) {
      points.push({ fighter, at: tried.at, elo: elos.get(fighter)! });
      last.set(fighter, elos.get(fighter)!);
    }
  }
  const now = ratingsOf(tries), at = tries.at(-1)?.at;
  for (const [fighter, elo] of now) if (last.get(fighter) !== elo) points.push({ fighter, at: at!, elo });
  return points;
}

/** Each fighter's compute, the mean of its readings by `COMPUTE_METHOD`, by id. */
export function computeOf(events: readonly HubEvent[]): Map<string, number> {
  const readings = new Map<string, number[]>();
  for (const e of events) if (e.type === "compute" && e.method === COMPUTE_METHOD) readings.set(e.fighter, [...readings.get(e.fighter) ?? [], e.compute]);
  return new Map([...readings].map(([fighter, all]) => [fighter, all.reduce((a, b) => a + b) / all.length]));
}

/**
 * **A fighter in words**, from the game's own names: its body's character (unless `body` is false),
 * its mind preset's label, what it holds where its hands are not empty, the physique and attributes
 * set, and the skills it holds beyond or lacks against its character's, among those offered.
 */
export function describe(c: Configuration, { body = true } = {}): string {
  const model = c.body as BodyModel, character = characterNamed(modelCharacter(model)), loadout = { left: c.loadout[0], right: c.loadout[1] } as Loadout;
  const offers = skillsFor(modelHolding(model, loadout)), named = (held: string) => {
    const [skill, variation] = held.split("/"), offer = offers.find((o) => o.skill === skill);
    return `${offer?.label ?? skill}${variation === skill || offer?.variations.length === 1 ? "" : ` (${variation})`}`;
  };
  const offered = new Set(offers.flatMap((o) => o.variations.map((v) => `${o.skill}/${v}`))), usual = character.skills.filter((s) => offered.has(s));
  const set = (values: Readonly<Record<string, number>>) => Object.entries(values).map(([key, value]) => `${key} ${value}`);
  return [...body ? [character.label] : [], MINDS[c.mind]?.label ?? c.mind, ...c.loadout.every((hand) => hand === "empty") ? [] : [`holding ${c.loadout.join(" and ")}`],
    ...set(c.physique), ...set(c.attributes), ...c.skills.filter((s) => !usual.includes(s)).map((s) => `+ ${named(s)}`),
    ...usual.filter((s) => !c.skills.includes(s)).map((s) => `− ${named(s)}`)].join(" · ");
}

/** A fighter on the frontier: what it is beside its body, its rating and its compute. */
export interface FrontierFighter {
  readonly fighter: string;
  readonly label: string;
  readonly rating: number;
  readonly compute: number;
  readonly configuration: Configuration;
}

/** Each body, physique and loadout apart: the frontier's default `group`. */
const sameBody = (c: Configuration) => JSON.stringify([c.body, c.physique, c.loadout]);

/** Every fighter both rated and read, as the frontier holds one. */
function rated(events: readonly HubEvent[]): FrontierFighter[] {
  const elo = ratingsOf(events), cost = computeOf(events);
  return [...pool(events).fighters].filter(([id]) => elo.has(id) && cost.has(id))
    .map(([id, configuration]) => ({ fighter: id, label: describe(configuration, { body: false }), rating: elo.get(id)!, compute: cost.get(id)!, configuration }));
}

/**
 * **The frontier**: every fighter rated and read no other of its `group` is both stronger and
 * cheaper than, the cheapest first; by default each body, physique and loadout apart.
 */
export function frontierOf(events: readonly HubEvent[], group = sameBody): FrontierFighter[] {
  const all = rated(events);
  const beaten = (e: FrontierFighter) => all.some((o) => o !== e && group(o.configuration) === group(e.configuration)
    && o.rating >= e.rating && o.compute <= e.compute && (o.rating > e.rating || o.compute < e.compute));
  return all.filter((e) => !beaten(e)).sort((a, b) => a.compute - b.compute);
}

/**
 * **How far below the frontier** each fighter rated and read stands, by id: the most rating any
 * other of its `group` (`frontierOf`'s) at no more compute holds over it, or 0. On the frontier, 0.
 */
export function belowFrontier(events: readonly HubEvent[], group = sameBody): Map<string, number> {
  const all = rated(events);
  return new Map(all.map((e) => [e.fighter, Math.max(0, ...all
    .filter((o) => group(o.configuration) === group(e.configuration) && o.compute <= e.compute).map((o) => o.rating - e.rating))]));
}

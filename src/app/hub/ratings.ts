/**
 * **The ratings worked out from the hub's record** (`facts.ts`): every fighter played and its
 * bouts, the ratings fitted to them and their history, each fighter's compute, the frontier of
 * rating against compute, and the fighters a submission or a skill task plays.
 */
import { median } from "../../evaluation/stats.ts";
import { bradleyTerry, ratingIntervals } from "../../evaluation/rating.ts";
import { characterNamed, modelCharacter, modelHolding, type BodyModel } from "../../core/bodies/models.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { DATA_VERSIONS, versioned } from "../../minds/catalog/versioned.ts";
import { isOptionMind, optionsOf, strikeless, type OptionMindConfig } from "../../minds/option/assembly/config.ts";
import type { Loadout } from "../../core/bodies/items/carried.ts";
import { randomStream, seedOf } from "../../core/math/random.ts";
import { defaultMind, MINDS, partLookup, skillsFor } from "../catalog.ts";
import {
  boutRefusal, canonicalText, COMPUTE_METHOD, mindOf, variationsOf, warmTurns,
  type Configuration, type HubEvent, type Limp, type Tried,
} from "./facts.ts";

/**
 * **The hub's era**: when the game's cleanup of its presets and ways up landed.
 * Ratings, their history, compute and the frontier are fitted over the plays and
 * readings from then on (`ofEra`): the fighters before it hold retired skills and Minds, and stay in
 * the record, named and played again by id (`pool`), out of the fit. A constant, not a file of the
 * hub's: it is what every copy of the game and every hub fits on, so it is kept in Git with the code
 * it is the era of, and moved by a commit when the game is cleaned again.
 */
export const ERA = "2026-12-19T18:10:00.000Z";

/**
 * **When the fitted data in place was last replaced** (`assets/minds/`): the plays and compute
 * readings before it of a fighter that reads any of it (`readsInPlace`), or whose fitted Mind is
 * named only by its preset, whose settings have moved since, are not of the fighter its id names
 * now. Such a play still rates whom it met, under a name of its own (`asPlayed`), on no
 * frontier. Moved by the commit that replaces the data, as `ERA` is by a cleanup.
 */
export const DATA_SINCE = "2026-12-21T22:40:00.000Z";

/**
 * The data version a fighter of `c` reads (`OptionMindConfig.data`): null for every asset in place,
 * undefined for a Mind that reads no fitted data.
 */
function dataVersionOf(c: Configuration): string | null | undefined {
  const mind = mindOf(c);
  return mind?.kind === "option" ? (mind as OptionMindConfig).data ?? null : undefined;
}

/** Every key some data version refits (`DATA_VERSIONS`): the fitted data a Mind reads in place where its own version holds none of it. */
const REFITTED = [...new Set(Object.values(DATA_VERSIONS).flat())];

/** Whether a fighter of `c` reads any fitted data in place: on no data version, or on one that refits only some of it. */
function readsInPlace(c: Configuration): boolean {
  const version = dataVersionOf(c);
  return version !== undefined && REFITTED.some((key) => versioned(key, version) === key);
}

/** The name the fighter `id` of `c`, played at `at`, is rated under: its id, or one apart where its data has been replaced since. */
const asPlayed = (id: string, c: Configuration, at: string): string =>
  at < DATA_SINCE && (typeof c.mind === "string" ? dataVersionOf(c) !== undefined : readsInPlace(c))
    ? `${id} on the data before ${DATA_SINCE}` : id;

/** The facts of the era (`ERA`): its plays and its readings of compute; every fact of another kind as it stands. */
export const ofEra = (events: readonly HubEvent[]): HubEvent[] =>
  events.filter((e) => e.type !== "tried" && e.type !== "compute" || e.at >= ERA);

/** The facts of fighters that played: a fighter the game refused has no games. */
const played = (events: readonly HubEvent[]): Tried[] => events.filter((e): e is Tried => e.type === "tried" && e.games !== undefined);

/**
 * Every fighter played, by id, and the bouts between each two of them: of every era, as the record
 * names them (`ofEra` for this one's). Two fighters' bouts are those of their latest play, whichever
 * of them was proposed: a play is every gap of the league's from both sides (`hub/play.mjs`), each
 * bout fixed by its recipe, so another play of the two is the same bouts, or on a game changed
 * since, the ones that say how they stand now.
 */
export function pool(events: readonly HubEvent[]) {
  const fighters = new Map<string, Configuration>();
  const games = new Map<string, { a: string; b: string; won: number; drawn: number; lost: number }>();
  for (const tried of played(events)) {
    fighters.set(tried.fighter, tried.configuration);
    for (const [opponent, [won, drawn, lost]] of Object.entries(tried.games!)) {
      games.set([tried.fighter, opponent].sort().join(" "), { a: tried.fighter, b: opponent, won, drawn, lost });
    }
  }
  return { fighters, games: [...games.values()] };
}

/**
 * **The variations being developed**, each as its body and variation: those whose last skill task
 * has not closed done (`Ended.met`). A fighter holding one is that task's reading (the fighters
 * its trial and its finish give the skill to), not a fighter of the record: it is not rated
 * (`fielded`), so it is on no frontier and on no task's panel, and a skill is developed against
 * the configurations there were before it. Once its task closes done, its holders are rated like
 * any other. The head punch's first task rated its holders as it went: ten fighters holding a
 * punch its bouts did not show to help, four of them the highest-rated. A variation the body's own
 * character holds (`stockHolds`) is not one: the game fields it as it stands, and the era rates the
 * game as it stands; its holders were read on no frontier while its task stood open at a measure. Nor is
 * one the character held in the era and holds no more (`ONCE_STOCK`): the fighters of its time are rated on.
 */
export function developing(events: readonly HubEvent[]): Set<string> {
  const of = new Map<string, string>();
  const open = new Set<string>();
  for (const e of events) {
    if (e.type === "skill-task") open.add(of.set(e.task, `${e.body} ${e.variation}`).get(e.task)!);
    else if ((e.type === "closed" || e.type === "reopened") && of.has(e.task)) {
      const closedDone = e.type === "closed" && e.met;
      open[closedDone ? "delete" : "add"](of.get(e.task)!);
    }
  }
  for (const held of open) {
    const [body, variation] = held.split(" ");
    if (ONCE_STOCK.has(held) || stockHolds(body!, variation!)) open.delete(held);
  }
  return open;
}

/**
 * Each body and variation its character held in the era (`ERA`) and holds no more, its task never closed done:
 * added to by the commit that takes the variation off the character, as no record says what one held.
 */
const ONCE_STOCK: ReadonlySet<string> = new Set(["man balance/push"]);

/** Whether the game's own character for the body model `body` holds `variation` (`characters.json`); none for a body with no character. */
function stockHolds(body: string, variation: string): boolean {
  try {
    return characterNamed(modelCharacter(body as BodyModel)).skills.includes(variation);
  } catch {
    return false;
  }
}

/**
 * The era's plays (`ofEra`) of the record's fighters, those holding no variation being developed
 * (`developing`), each without its bouts against the others: those of no play of the era (a skill's
 * finish played against a panel drawn before it) and those holding one; each under the name it was
 * played as (`asPlayed`).
 */
function fielded(events: readonly HubEvent[]): Tried[] {
  const unfinished = developing(events);
  const all = played(ofEra(events));
  const holdsUnfinished = (c: Configuration) => c.skills.some((variation) => unfinished.has(`${c.body} ${variation}`));
  const kept = all.filter(({ configuration }) => !holdsUnfinished(configuration));
  const fitted = new Map(kept.map((tried) => [tried.fighter, tried.configuration]));
  return kept.map((tried) => ({
    ...tried,
    fighter: asPlayed(tried.fighter, tried.configuration, tried.at),
    games: Object.fromEntries(Object.entries(tried.games!).flatMap(([opponent, games]) => {
      const configuration = fitted.get(opponent);
      return configuration ? [[asPlayed(opponent, configuration, tried.at), games]] : [];
    })),
  }));
}

/** The fighters the ratings are fitted to (`fielded`), by id, and their bouts between them (`pool`). */
export const fittedPool = (events: readonly HubEvent[]) => pool(fielded(events));

/** The fighters of `plays` (`fielded`), played or met, by name, and their bouts as games by index: a win 1, a draw a half, a loss 0. */
function gamesOf(plays: readonly Tried[]): { names: string[]; scored: { i: number; j: number; score: number }[] } {
  const { fighters, games } = pool(plays);
  // An opponent is rated by the bouts it was met in: on data replaced since, or not yet played again on what replaced it.
  const names = [...new Set([...fighters.keys(), ...games.flatMap(({ a, b }) => [a, b])])];
  const index = new Map(names.map((name, i) => [name, i]));
  const scored = games.flatMap((g) => ([[1, g.won], [0.5, g.drawn], [0, g.lost]] as const)
    .flatMap(([score, count]) => Array.from({ length: count }, () => ({ i: index.get(g.a)!, j: index.get(g.b)!, score }))));
  return { names, scored };
}

/**
 * Each fighter's rating as the bouts of `plays` (`fielded`) fit it (`bradleyTerry`, mean 1000), by
 * name; `near`, ratings close to them, to begin from.
 */
function eloOf(plays: readonly Tried[], near: ReadonlyMap<string, number> = new Map()): Map<string, number> {
  const { names, scored } = gamesOf(plays);
  const elos = names.length ? bradleyTerry(names.length, scored, { mean: 1000, from: names.map((name) => near.get(name) ?? 1000) }) : [];
  return new Map(names.map((name, i) => [name, Math.round(elos[i]!)]));
}

/** Each fighter's rating, fitted to every bout between the record's fighters (`fielded`, `eloOf`), by the name it was played as. */
export const ratingsOf = (events: readonly HubEvent[]): Map<string, number> => eloOf(fielded(events));

/**
 * Each fighter's 95 % interval of its rating (`ratingIntervals`: refits to its pairings drawn again),
 * fitted as `ratingsOf` fits, by id: how far a rating may be from where it stands for want of bouts.
 */
export function ratingIntervalsOf(events: readonly HubEvent[]): Map<string, readonly [number, number]> {
  const { names, scored } = gamesOf(fielded(events));
  const intervals = names.length ? ratingIntervals(names.length, scored, { mean: 1000 }) : [];
  return new Map(names.map((name, i) => [name, [Math.round(intervals[i]![0]), Math.round(intervals[i]![1])] as const]));
}

/**
 * The ratings over time: after each fighter played, its rating and its opponents', as every bout to
 * then fits them; and at the last play, every fighter's whose rating moved since its own last point,
 * so each fighter's last point is its rating now (`ratingsOf`).
 */
export function ratingHistory(events: readonly HubEvent[]): { fighter: string; at: string; elo: number }[] {
  const tries = fielded(events).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const points = [];
  const last = new Map<string, number>();
  let elos = new Map<string, number>();
  for (let k = 0; k < tries.length; k++) {
    const tried = tries[k]!;
    elos = eloOf(tries.slice(0, k + 1), elos);
    for (const fighter of [tried.fighter, ...Object.keys(tried.games!)]) {
      points.push({ fighter, at: tried.at, elo: elos.get(fighter)! });
      last.set(fighter, elos.get(fighter)!);
    }
  }
  const at = tries.at(-1)?.at;
  for (const [fighter, elo] of elos) if (last.get(fighter) !== elo) points.push({ fighter, at: at!, elo });
  return points;
}

/**
 * What each bout its readings of the era (`ofEra`) by `COMPUTE_METHOD` timed once warm (`warmTurns`) read of a fighter's
 * compute, by the name it was read as (`asPlayed`) and then by the bout: one played again in a later reading is the same.
 */
function computeBouts(events: readonly HubEvent[]): Map<string, Map<string, number[]>> {
  const read = new Map<string, Map<string, number[]>>();
  const { fighters } = pool(events);
  for (const e of ofEra(events)) {
    if (e.type !== "compute" || e.method !== COMPUTE_METHOD) continue;
    const configuration = fighters.get(e.fighter);
    const name = configuration ? asPlayed(e.fighter, configuration, e.at) : e.fighter;
    const bouts = read.get(name) ?? new Map<string, number[]>();
    (e.turns ? warmTurns(e.turns) : [e.compute]).forEach((one, k) => {
      const bout = e.turns ? `${e.dither ?? 0} ${k}` : "its one";
      bouts.set(bout, [...bouts.get(bout) ?? [], one]);
    });
    read.set(name, bouts);
  }
  return read;
}

/**
 * Each fighter's compute, by name: the middle of the bouts it was read on (`computeBouts`), each once however often it was
 * played again, so one timed beside other work does not move it.
 */
export const computeOf = (events: readonly HubEvent[]): Map<string, number> =>
  new Map([...computeBouts(events)].map(([fighter, bouts]) => [fighter, median([...bouts.values()].map(median))]));

/**
 * Each fighter's 95 % interval of its compute, by name: how far it may be from where it stands for want of bouts, as one
 * fighter's bouts cost more or less by their course. How much they do is read over every fighter of its Mind's kind, three
 * bouts being too few to say it of one; none where no fighter of the kind was read on two.
 */
export function computeIntervalsOf(events: readonly HubEvent[]): Map<string, readonly [number, number]> {
  const { fighters } = pool(events);
  const compute = computeOf(events);
  const read = [...computeBouts(events)].map(([fighter, bouts]) => {
    const configuration = fighters.get(fighter);
    const logs = [...bouts.values()].map((all) => Math.log(median(all)));
    const mean = logs.reduce((sum, one) => sum + one, 0) / logs.length;
    const kind = configuration && mindOf(configuration)?.kind;
    return { fighter, kind, count: logs.length, squares: logs.reduce((sum, one) => sum + (one - mean) ** 2, 0) };
  });
  return new Map(read.flatMap(({ fighter, kind, count }) => {
    const alike = read.filter((one) => one.kind === kind);
    const free = alike.reduce((sum, one) => sum + one.count - 1, 0);
    if (free === 0) return [];
    const spread = Math.sqrt(alike.reduce((sum, one) => sum + one.squares, 0) / free);
    // A middle's error is a mean's by the root of pi over 2, of many bouts drawn normally; of three, a little less.
    const within = Math.exp(1.96 * spread * Math.sqrt(Math.PI / 2 / count));
    const middle = compute.get(fighter)!;
    return [[fighter, [middle / within, middle * within]] as const];
  }));
}

/**
 * How far the next reading of `fighter`'s compute moves the gaps its bouts start at (`hub/play.mjs`), m: a centimetre for each
 * reading had, so its bouts are new ones. Read again at the same gaps, one agreed with itself within 2% where bouts apart by
 * no more than their course differ by 9%, so the second said nothing of how near the first was.
 */
export const computeDither = (events: readonly HubEvent[], fighter: string): number =>
  events.filter((e) => e.type === "compute" && e.fighter === fighter && e.method === COMPUTE_METHOD).length / 100;

/**
 * The fighters rated on the era whose compute has yet to be read, by id: those the frontier cannot place. One whose plays
 * are all from before its data was replaced (`asPlayed`) has no rating of its own, so nothing asks its compute.
 */
export function unread(events: readonly HubEvent[]): [string, Configuration][] {
  const rated = ratingsOf(events);
  const read = computeOf(events);
  return [...pool(ofEra(events)).fighters].filter(([id]) => rated.has(id) && !read.has(id));
}

/** Each setting of `config` by its dotted path, an array or a value a leaf. */
export function leavesOf(config: unknown, at = ""): Map<string, unknown> {
  if (!config || typeof config !== "object" || Array.isArray(config)) return new Map([[at, config]]);
  return new Map(Object.entries(config).flatMap(([key, value]) => [...leavesOf(value, at ? `${at}.${key}` : key)]));
}

/**
 * **The settings `mind` sets otherwise than `base`**, each a leaf's path (`leavesOf`): a setting
 * `mind` leaves out under a part of another kind than `base`'s is no change of its own, the kind's
 * being the change (a chooser that searches nothing holds none of the tree's).
 */
export function changedSettings(base: unknown, mind: unknown): string[] {
  const from = leavesOf(base);
  const to = leavesOf(mind);
  const rekinded = (path: string) => path.split(".").some((_, k, words) => {
    const kind = [...words.slice(0, k), "kind"].join(".");
    return to.has(kind) && canonicalText(from.get(kind)) !== canonicalText(to.get(kind));
  });
  return [...new Set([...from.keys(), ...to.keys()])]
    .filter((path) => canonicalText(from.get(path)) !== canonicalText(to.get(path)))
    .filter((path) => to.has(path) || !rekinded(path));
}

/** A setting's value in words: a part by its values, a list by its items. */
const valueText = (value: unknown): string => Array.isArray(value) ? value.map(valueText).join(" and ") || "none"
  : value && typeof value === "object" ? Object.values(value).map(valueText).join(" ") : String(value);

/**
 * What `config` sets otherwise than `base` (`changedSettings`), each by its name (its path's last
 * word, its part's where that is the part's kind), "none" where it leaves one out.
 */
function changesText(base: unknown, config: unknown): string[] {
  const to = leavesOf(config);
  return changedSettings(base, config).map((path) => {
    const words = path.split(".");
    const name = words.at(-1) === "kind" && words.length > 1 ? words.at(-2)! : words.at(-1)!;
    return `${name} ${to.has(path) ? valueText(to.get(path)) : "none"}`;
  });
}

/** The Options `mind` lists, each with its name (its skill's where it has one) and its key, its kind beside that. */
function namedOptions(mind: OptionMindConfig) {
  return optionsOf(mind, partLookup).map((option) => {
    const { skill } = option as { readonly skill?: { readonly kind: string; readonly variation?: string } };
    const name = skill ? [skill.kind, ...skill.variation ? [skill.variation] : []].join("/") : option.kind;
    return { option, name, key: `${option.kind} ${name}` };
  });
}

/** `mind`, an Option Mind's Options by their keys (`namedOptions`), so each one's settings are told apart (`changedSettings`). */
export const optionsApart = (mind: MindConfig): object => isOptionMind(mind)
  ? { ...mind, options: Object.fromEntries(namedOptions(mind).map(({ key, option }) => [key, option])) }
  : mind;

/**
 * **The Options `mind` names, in words**: each it sets otherwise than `base`'s of the same kind and
 * skill, by its skill, and each it adds or leaves out; none where it only names or orders `base`'s.
 */
function optionsText(base: OptionMindConfig, mind: OptionMindConfig): string[] {
  const from = namedOptions(base);
  const to = namedOptions(mind);
  return [
    ...to.flatMap(({ option, name, key }) => {
      const usual = from.find((one) => one.key === key);
      if (!usual) return [`+ ${name}`];
      const changed = changesText(usual.option, option);
      return changed.length ? [`${name} (${changed.join(", ")})`] : [];
    }),
    ...from.filter(({ key }) => !to.some((one) => one.key === key)).map(({ name }) => `− ${name}`),
  ];
}

/**
 * **A mind in words**: its preset's label; a mind of its own, what it sets otherwise than its
 * body's default preset (`changesText`), its Options one by one (`optionsText`).
 */
function mindLabel(c: Configuration, loadout: Loadout): string {
  if (typeof c.mind === "string") return MINDS[c.mind]?.label ?? c.mind;
  const base = defaultMind(c.body as BodyModel, loadout);
  const label = Object.values(MINDS).find((preset) => preset.config === base)?.label ?? "Default";
  const mind = c.mind;
  const listed = isOptionMind(mind) && isOptionMind(base) && canonicalText(mind.options) !== canonicalText(base.options);
  // What differs from the body's default Mind, which every Mind of a config is read against; nothing, that Mind's name.
  const changed = listed
    ? [...changesText({ ...base, options: null }, { ...mind, options: null }), ...optionsText(base, mind)]
    : changesText(base, mind);
  return changed.join(", ") || label;
}

/**
 * **A fighter in words**, from the game's own names: its body's character (unless `body` is false),
 * its mind's (`mindLabel`), what it holds where its hands are not empty, the physique and attributes
 * set, and the skills it holds beyond or lacks against its character's, among those offered.
 */
export function describe(c: Configuration, { body = true } = {}): string {
  const model = c.body as BodyModel;
  const character = characterNamed(modelCharacter(model));
  const loadout = { left: c.loadout[0], right: c.loadout[1] } as Loadout;
  const offers = skillsFor(modelHolding(model, loadout));
  const named = (entry: string) => {
    const [skill, variation] = entry.split("/");
    const offer = offers.find((o) => o.skill === skill);
    return `${offer?.label ?? skill}${variation === skill || offer?.variations.length === 1 ? "" : ` (${variation})`}`;
  };
  const offered = new Set(offers.flatMap((o) => o.variations.map((v) => `${o.skill}/${v}`)));
  const usual = character.skills.filter((s) => offered.has(s));
  const set = (values: Readonly<Record<string, number>>) => Object.entries(values).map(([key, value]) => `${key} ${value}`);
  return [
    ...body ? [character.label] : [],
    mindLabel(c, loadout),
    ...c.loadout.every((hand) => hand === "empty") ? [] : [`holding ${c.loadout.join(" and ")}`],
    ...set(c.physique),
    ...set(c.attributes),
    // A skill its holding is not offered (a weapon's, in empty hands) is never used, and says nothing.
    ...c.skills.filter((s) => offered.has(s) && !usual.includes(s)).map((s) => `+ ${named(s)}`),
    ...usual.filter((s) => !c.skills.includes(s)).map((s) => `− ${named(s)}`),
  ].join(" · ");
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

/** Whether the data version a fighter of `c` names is the game's: one on the hub's machine alone is on no frontier. */
function onShippedData(c: Configuration): boolean {
  const version = dataVersionOf(c);
  return !version || version in DATA_VERSIONS;
}

/** Every fighter both rated and read, on the game's data as it is now (`asPlayed`, `onShippedData`), as the frontier holds one. */
export function rated(events: readonly HubEvent[]): FrontierFighter[] {
  const elo = ratingsOf(events);
  const cost = computeOf(events);
  return [...pool(events).fighters].filter(([id, c]) => elo.has(id) && cost.has(id) && onShippedData(c))
    .map(([id, configuration]) => ({
      fighter: id,
      label: describe(configuration, { body: false }),
      rating: elo.get(id)!,
      compute: cost.get(id)!,
      configuration,
    }));
}

/**
 * **The frontier**: every fighter rated and read no other of its `group` is both stronger and
 * cheaper than, the cheapest first; by default each body, physique and loadout apart.
 */
export const frontierOf = (events: readonly HubEvent[], group = sameBody): FrontierFighter[] => frontOf(rated(events), group);

/** How far under the last fighter listed the next must rate (`listedOf`), Elo: nearer, the two are hardly told apart. */
const LISTED_APART = 50;

/** How far apart two neighbours of the list may rate before one between them is listed too (`listedOf`), Elo. */
const LISTED_GAP = 300;

/** Whether a fighter of `c` never attacks: its Mind does nothing, or holds no Option that strikes (`strikeless`). */
export function passive(c: Configuration): boolean {
  const mind = mindOf(c);
  return mind !== null && (mind.kind === "noop:mind" || isOptionMind(mind) && strikeless(optionsOf(mind, partLookup), partLookup));
}

/**
 * **The fighters that ground the ratings**, by id: of each Mind that never attacks (`passive`), the
 * one played last the game still plays. Every fighter rated meets them (`panelOf`): a rating read
 * only between fighters that wait for each other says nothing of whether they can fight.
 */
export function groundsOf(events: readonly HubEvent[]): string[] {
  const by = new Map<string, string>();
  for (const [id, c] of fittedPool(events).fighters) {
    if (passive(c) && boutRefusal(c) === null) by.set(JSON.stringify(mindOf(c)), id);
  }
  return [...by.values()];
}

/** The fighters that won over half their bouts against every one of `groundsOf`, by id: who has not met one has not shown it. */
export function fightersOf(events: readonly HubEvent[]): Set<string> {
  const { fighters, games } = fittedPool(events);
  const beat = (id: string, ground: string) => games.some(({ a, b, won, drawn, lost }) =>
    (a === id && b === ground && 2 * won > won + drawn + lost) || (b === id && a === ground && 2 * lost > won + drawn + lost));
  const grounds = groundsOf(events);
  return new Set([...fighters.keys()].filter((id) => !grounds.includes(id) && grounds.every((ground) => beat(id, ground))));
}

/**
 * **The fighters the game lists**, out of `all` it could (`rated`), the weakest first: a few of each
 * body, physique and loadout, across the range they rate. The strongest, and down the frontier each
 * that rates over `LISTED_APART` under the last; and between two over `LISTED_GAP` apart, the one
 * that rates nearest their middle, on the frontier or not, the range going down to the strongest that
 * never attacks. The frontier is of those the game plays now
 * (`boutRefusal`), one retired since would else keep off the list a fighter it beat, that `fight`
 * (`fightersOf`): one that waits for its foe draws with a foe that waits. One that never attacks is a
 * target, not one of them, yet it keeps off the frontier what is weaker than it.
 */
export function listedOf(all: readonly FrontierFighter[], fight: ReadonlySet<string>): FrontierFighter[] {
  const played = all.filter((e) => boutRefusal(e.configuration) === null && (passive(e.configuration) || fight.has(e.fighter)));
  const fighters = played.filter((e) => !passive(e.configuration));
  const listed = new Map<string, FrontierFighter[]>();
  for (const e of frontOf(played).filter((one) => fighters.includes(one)).reverse()) {
    const down = listed.get(sameBody(e.configuration)) ?? [];
    const last = down.at(-1);
    if (!last || e.rating < last.rating - LISTED_APART) listed.set(sameBody(e.configuration), [...down, e]);
  }
  return [...listed].flatMap(([body, down]) => {
    const own = played.filter((e) => sameBody(e.configuration) === body);
    const idle = own.filter((e) => passive(e.configuration)).sort((a, b) => b.rating - a.rating);
    return spread([...down, ...idle.slice(0, 1)], own.filter((e) => fighters.includes(e)));
  }).filter((e) => fighters.includes(e)).sort((a, b) => a.rating - b.rating);
}

/** `listed`, the strongest first, with one of `fighters` between each two of it over `LISTED_GAP` apart that has one (`listedOf`). */
function spread(listed: readonly FrontierFighter[], fighters: readonly FrontierFighter[]): FrontierFighter[] {
  return listed.flatMap((above, k) => {
    const below = listed[k + 1];
    if (!below || above.rating - below.rating <= LISTED_GAP) return [above];
    const off = (e: FrontierFighter) => Math.abs(e.rating - (above.rating + below.rating) / 2);
    const between = fighters.filter((e) => e.rating < above.rating - LISTED_APART && e.rating > below.rating + LISTED_APART);
    if (!between.length) return [above];
    const middle = between.reduce((a, b) => off(b) < off(a) ? b : a);
    return spread([above, middle, below], fighters).slice(0, -1);
  });
}

/** Those of `all` no other of its `group` is both stronger and cheaper than, the cheapest first. */
function frontOf(all: readonly FrontierFighter[], group = sameBody): FrontierFighter[] {
  const on = new Set<FrontierFighter>();
  // A fighter is on it when it rates higher than every cheaper fighter of its group and no fighter of its compute rates higher.
  for (const block of computeBlocks(all, group)) {
    if (block.top > block.cheaperBest) {
      for (const e of block.fighters) if (e.rating === block.top) on.add(e);
    }
  }
  return all.filter((e) => on.has(e)).sort((a, b) => a.compute - b.compute);
}

/**
 * The fighters of each `group` by equal compute, cheapest first, each block with its best rating
 * (`top`) and the best of every cheaper fighter of its group (`cheaperBest`, -Infinity with none):
 * one sort and one pass, so the frontier's work grows as N log N, not N².
 */
function computeBlocks(all: readonly FrontierFighter[], group: (c: Configuration) => string) {
  const groups = new Map<string, FrontierFighter[]>();
  const blocks: { fighters: FrontierFighter[]; top: number; cheaperBest: number }[] = [];
  for (const e of all) {
    const key = group(e.configuration);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(e);
  }
  for (const members of groups.values()) {
    const sorted = [...members].sort((a, b) => a.compute - b.compute);
    let cheaperBest = -Infinity;
    for (let i = 0; i < sorted.length;) {
      let j = i;
      while (j < sorted.length && sorted[j]!.compute === sorted[i]!.compute) j++;
      const fighters = sorted.slice(i, j);
      const top = Math.max(...fighters.map((e) => e.rating));
      blocks.push({ fighters, top, cheaperBest });
      cheaperBest = Math.max(cheaperBest, top);
      i = j;
    }
  }
  return blocks;
}

/**
 * How many frontier fighters a submission plays at most (`panelOf`), and how many fighters a skill
 * task is judged on and against (`strongest`).
 */
export const PANEL_SIZE = 6;

/** A panel fighter must play the Arena's bouts and be a subject the bank plays (`entrantOf`). */
function panelRefusal(c: Configuration): string | null {
  return boutRefusal(c) ?? (variationsOf(c) ? null : "it holds a skill its body is not offered, so the bank cannot play it");
}

/**
 * **The fighters a skill task on `body` is judged on and against**, fixed as it opens: the
 * `size` highest-rated of the frontier (`frontierOf`, every body's), the strongest first. Two
 * have a place among them whatever their rating, the last of the others giving theirs: `body`'s
 * own highest-rated of the frontier, so the skill has a fighter to be read on, and the opponent
 * of the task's bar (`against`, `Bar`), so a skill held to a bar is read against the fighter the
 * bar names from its first measure. The bar's opponent is fought and never read on, so it is not
 * the body's own; it is the one fighter here the rules below do not choose (`barRefusal` checks
 * it on opening and redraw), and it comes last where it is not of the frontier. The frontier, because its fighters differ in
 * kind, each the strongest at what it costs: the highest-rated of every fighter were six of one
 * Mind a setting apart (the head punch's, 1100 to 1109, two of them the same fights), a skill
 * read in its own mirror. Where it holds fewer than `size`, the frontier of the fighters left is
 * drawn from too, and so on: one strong fighter's frontier was itself, a reflex and two no-ops, and
 * the low kick was to be read against those three. The strongest of them, because the frontier
 * always holds its cheapest
 * fighter, a body lying limp, and none that never attacks (`passive`) or is said not to (`Limp`): a skill
 * that hits a body lying still reads as helping. Only those the game and the bank play now:
 * the record keeps fighters whose Mind or skills have since left the game, rated and on the frontier, and a fight
 * reading that names one fails whole (the head punch's, on `option-imitator-forked`). A fighter
 * holding a variation being developed is not rated (`developing`), so none here holds the task's
 * unless the body's own character does: that one is read on as it is, against itself without it
 * (`subjectsOf`, `hub/fights.mjs`). Fixed, because
 * every trial and finish adds bouts the ratings are fitted to again: read from them each time, a
 * task's opponents would change under it, and a change could not be set beside the code it
 * changed.
 */
export function strongest(events: readonly HubEvent[], body: string, against: string | null = null, size = PANEL_SIZE): string[] {
  const limp = new Set(events.filter((e): e is Limp => e.type === "limp").map((e) => e.fighter));
  let left = rated(events).filter((e) => !limp.has(e.fighter) && !passive(e.configuration) && !panelRefusal(e.configuration));
  const front: FrontierFighter[] = [];
  while (left.length && front.length < size) {
    front.push(...frontOf(left));
    left = left.filter((e) => !front.includes(e));
  }
  front.sort((a, b) => b.rating - a.rating || a.fighter.localeCompare(b.fighter));
  const ranked = front.map((e) => e.fighter);
  const own = front.find((e) => e.configuration.body === body && e.fighter !== against)?.fighter;
  const seated = [against, own].filter((one): one is string => typeof one === "string");
  const others = ranked.filter((id) => !seated.includes(id)).slice(0, Math.max(0, size - seated.length));
  return [...ranked.filter((id) => others.includes(id) || seated.includes(id)), ...seated.filter((id) => !ranked.includes(id))];
}

/**
 * **Why `against` cannot be the opponent of a bar** on a task on `variation`, or null where it
 * can. It is asked what a panel's fighters are (`strongest`), all but a place on the frontier: a
 * fighter of the record, of a Mind the game plays now, not said not to fight back, not holding
 * the variation, and one the bank plays (`entrantOf`), so the task's fights are read against it.
 */
export function barRefusal(events: readonly HubEvent[], against: string, variation: string): string | null {
  const foe = pool(events).fighters.get(against);
  if (!foe) return `${against} is no fighter of the record: propose it in the ratings task first`;
  const reason = panelRefusal(foe);
  if (reason) return `${against}: ${reason}`;
  if (events.some((e) => e.type === "limp" && e.fighter === against)) return `${against} is said not to fight back`;
  if (foe.skills.includes(variation)) {
    return `${against} holds ${variation}: a skill is read against fighters that stay as they are while it changes`;
  }
  return null;
}

/**
 * **The fighters a submission `id` plays**, `size` at most: first the `grounds` (`groundsOf`), on
 * the frontier or not, then those of `front` (`frontierOf`, cheapest first, each with its rating) in
 * its order, all of them where they fit. Where they do not and its strength is guessed (`near`, a
 * rating: `guessedRating`), it plays those rated nearest it, whose bouts against it are the least
 * sure and so say the most of it: a panel drawn at random spent two or three of six on the no-op and
 * reflex fighters a fighter of 1100 beats 20 to 2, and read it ±100. Unguessed, it plays some drawn
 * at random. Ties and draws are by `id` as the seed: the same fighter submitted again draws
 * the same ones, and different fighters draw different ones. This keeps a submission's bouts fixed
 * however large the frontier grows. Another `seed` draws a fresh panel of the same fighter (the
 * frontier search's second play of one that joined, `hub/search.mjs`).
 */
export function panelOf(front: readonly Pick<FrontierFighter, "fighter" | "rating">[], id: string, size = PANEL_SIZE, seed = 0,
  near: number | undefined = undefined, grounds: readonly string[] = []): string[] {
  const seated = grounds.filter((ground) => ground !== id);
  const others = front.filter((e) => e.fighter !== id && !seated.includes(e.fighter));
  const free = Math.max(0, size - seated.length);
  const ids = others.map((e) => e.fighter);
  const draw = randomStream(seedOf(seed, id));
  if (near === undefined || ids.length <= free) {
    while (ids.length > free) ids.splice(Math.floor(draw.next() * ids.length), 1);
    return [...seated, ...ids];
  }
  const nearest = others
    .map((e) => ({ fighter: e.fighter, gap: Math.abs(e.rating - near), tie: draw.next() }))
    .sort((a, b) => a.gap - b.gap || a.tie - b.tie)
    .slice(0, free)
    .map((e) => e.fighter);
  return [...seated, ...ids.filter((fighter) => nearest.includes(fighter))];
}

/** A configuration's settings as leaves, each its path and its value as text; a skill held, a leaf of its own. */
function settingsOf(c: Configuration): Map<string, string> {
  const leaves = new Map<string, string>();
  const walk = (value: unknown, path: string): void => {
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`);
    } else leaves.set(path, JSON.stringify(value));
  };
  walk({ ...c, skills: null }, "");
  for (const skill of c.skills) leaves.set(`skill ${skill}`, "held");
  return leaves;
}

/** How many settings `a` and `b` differ by (`settingsOf`): each leaf one holds and the other does not, or holds otherwise. */
function settingsApart(a: Configuration, b: Configuration): number {
  const x = settingsOf(a);
  const y = settingsOf(b);
  let apart = 0;
  for (const key of new Set([...x.keys(), ...y.keys()])) if (x.get(key) !== y.get(key)) apart++;
  return apart;
}

/**
 * **How strong the fighter `id` of `configuration` is guessed to be** before it plays (`panelOf`'s
 * `near`): its own rating where it is rated; else that of the rated fighter of its body whose
 * configuration differs from it by the fewest settings (`settingsApart`: a proposal one change
 * from a fighter, that fighter's), the higher-rated of those as near; none with none of its body.
 */
export function guessedRating(events: readonly HubEvent[], id: string, configuration: Configuration): number | undefined {
  const ratings = ratingsOf(events);
  const own = ratings.get(id);
  if (own !== undefined) return own;
  const { fighters } = fittedPool(events);
  let best: { apart: number; rating: number } | undefined;
  for (const [fighter, rating] of ratings) {
    const other = fighters.get(fighter);
    if (!other || other.body !== configuration.body) continue;
    const apart = settingsApart(other, configuration);
    if (!best || apart < best.apart || apart === best.apart && rating > best.rating) best = { apart, rating };
  }
  return best?.rating;
}

/**
 * **How far below the frontier** each fighter rated and read stands, by id: the most rating any
 * other of its `group` (`frontierOf`'s) at no more compute holds over it, or 0. On the frontier, 0.
 */
export function belowFrontier(events: readonly HubEvent[], group = sameBody): Map<string, number> {
  const all = rated(events);
  const below = new Map<FrontierFighter, number>();
  for (const { fighters, top, cheaperBest } of computeBlocks(all, group)) {
    for (const e of fighters) below.set(e, Math.max(0, top - e.rating, cheaperBest - e.rating));
  }
  return new Map(all.map((e) => [e.fighter, below.get(e)!]));
}

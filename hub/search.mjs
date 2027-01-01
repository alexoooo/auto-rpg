/**
 * **The frontier search** (`POST /frontier/search`): the hub
 * proposing fighters to its own ratings workflow, in series, to find the frontier of a body holding
 * a loadout rather than guess it. Each proposal is one change (`movesOf`) from a fighter of the
 * era's frontier of that body (`frontierOf`, `ERA`): a skill the body is offered added, one it holds
 * dropped or swapped for another variation of its skill, one of its Option Mind's settings moved a
 * step within its range (`SETTINGS`), its chooser another kind, or its data a version written since
 * (`dataMoves`). Of every such change not yet
 * played, it plays the one a draw of the part model makes the best (`thompsonPick`),
 * drawn by the search's seed and its place, so a run is repeatable and a restart draws
 * the same: what reads well is played near, what is unknown is drawn widely and so tried, and what
 * is known to be bad is left. The first, where the frontier holds none of the body, is the body's character as the
 * game fields it (`fielded`). A configuration played on the era, or refused there, is not proposed
 * again, nor one that plays as it (`playsAs`); one the game refuses is recorded refused by the
 * ratings workflow, as any is, and costs no bout and no place in the budget. A fighter of the frontier is played once more against a fresh
 * panel (`freshPanel`), opponents it has not met, before the search proposes from it: a panel of six
 * can put a fighter on the frontier by its draw. Asked to search `from` a fighter, it proposes from
 * that one, on the frontier or not, and from those it finds that join the frontier, and plays no
 * other again. It plays through the ratings task (`plays`, given
 * by the server), so it waits on an agent holding the task and its bouts run alone on the hub's
 * queue, never beside a skill task's job; it ends at its budget of proposals played, when nothing is
 * left to propose, on a failure of the bouts, or asked to stop after the fighter in play. Its state
 * is kept in `file` (`.tmp/hub/frontier-search.json`): stopped by a restart, it goes on from it when
 * the hub is asked to resume (`POST /resume`), its fighter in play proposed again, drawn the same.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { defaultMind, GAME, skillsFor } from "../src/app/catalog.ts";
import { DATA_VERSIONS } from "../src/minds/catalog/versioned.ts";
import { characterNamed, isBodyModel, modelCharacter } from "../src/core/bodies/models.ts";
import { randomStream, seedOf } from "../src/core/math/random.ts";
import { bodyHolding, boutRefusal, mindOf, namedMind } from "../src/app/hub/facts.ts";
import { computeOf, developing, fittedPool, frontierOf, groundsOf, ofEra, PANEL_SIZE, panelOf, passive, pool, ratingsOf, unlanded } from "../src/app/hub/ratings.ts";
import { drawable } from "./focus.mjs";
import { partsOf, partValuesOf } from "../src/app/hub/parts.ts";
import { CHOOSERS } from "../src/app/registration/option-choosers.ts";
import { FEW_TERMS_PART } from "../src/minds/option/choosers/objectives.ts";
import { partOffered } from "../src/parts/fields.ts";
import { fighterId } from "./fighter.mjs";

/** The least and the most the number field `key` of `part` offers. */
const rangeOf = (part, key) => {
  const { least, most } = part.fields.find((field) => field.key === key);
  return [least, most];
};

/**
 * **The Option Mind's settings the search moves**, each by its path in the Mind's config: a number
 * moved a `step` up or down within its `range` (one left out, to either end of it), or one of its
 * `choices`, null leaving it out. Aggression's range is its field's own (`FEW_TERMS_PART`); the other
 * ranges are those the one-setting presets of `option-tuned` tried (`src/entrants/option/mind.ts`
 * before 2026-12-19), the steps their spacing: aggression and initiative of its objective, how much a state's best line counts against their mean (`best`),
 * its runs a search, how long the foe is carried on (`carry`, s) and its search's work kept (`keeps`,
 * s), how often it decides afresh (`rethink`, s) and looks (`rate`, Hz); whether a prior guides its
 * runs (`prior`), its kind of leaf, how far its tail reaches (`tail`) and where it prices the ends
 * it leaves (`ends`), and each prediction measured or left
 * to its model (`predictions.*`). A `chooser.` setting moves only a chooser whose kind takes it
 * (`ChooserPart.keys`), and one that only the tail reads (`tailRead`) a chooser whose leaf is the tail; the chooser's kind
 * itself is moved by `chooserMoves`.
 */
export const SETTINGS = Object.freeze([
  { path: "chooser.objective.aggression", range: rangeOf(FEW_TERMS_PART, "aggression"), step: 1 },
  { path: "chooser.objective.initiative", range: [0.15, 0.6], step: 0.15 },
  { path: "chooser.best", range: [0, 1], step: 0.25 },
  { path: "chooser.runs", range: [5, 50], step: 5 },
  { path: "chooser.carry", range: [0.25, 0.75], step: 0.25 },
  { path: "chooser.keeps", range: [0.25, 0.75], step: 0.25 },
  { path: "rethink", range: [0.05, 0.4], step: 0.05 },
  { path: "rate", range: [10, 60], step: 10 },
  { path: "chooser.prior", choices: ["took", null] },
  { path: "chooser.leaf", choices: ["tail", "state-value-by-when"] },
  { path: "chooser.tail", choices: ["risen", null], tailRead: true },
  { path: "chooser.ends", choices: ["landed", null], tailRead: true },
  ...["walkArrivalTime", "strikeOutcomes"].map((reading) => ({ path: `predictions.${reading}`, choices: ["measured", null] })),
].map((setting) => Object.freeze(setting)));

/**
 * **How widely a part no fitted fighter holds is drawn**: its worth, Elo, the part model's prior
 * (`PRIOR`, one log-odds); its compute, log, about a factor of 1.6 either way. Drawn this widely, a
 * new skill, setting or chooser draws high often enough to be played, and then is known.
 */
export const NEW_PART = Object.freeze({ worth: 400 / Math.LN10, cost: 0.5 });
/** The most Elo a round's draw sets against a unit of log compute (`thompsonPick`): from none, the strongest whatever its cost, to as much as the frontier gives for its cheapest fighters. */
export const COMPUTE_PRICE = 500;

/** A normal draw, mean 0 and spread 1, from `random` (Box and Muller). */
function normal(random) {
  return Math.sqrt(-2 * Math.log(1 - random.next())) * Math.cos(2 * Math.PI * random.next());
}

/**
 * **The candidate a round of Thompson sampling plays**: each
 * part's worth and compute drawn once from what the part model reads of it (`values`, `PartValue`),
 * a part held by no fitted fighter widely (`NEW_PART`) and one every fighter holds (in `known`, not
 * in `values`) as nothing, and a price of compute drawn from none to `COMPUTE_PRICE`, so each round
 * looks at another stretch of the frontier; the candidate whose parts sum the most, its worth less
 * its compute at that price. `candidates` are `{ parts }`; `random` a stream (`next()`). Its index.
 */
function thompsonPick(candidates, values, known, random) {
  const price = random.next() * COMPUTE_PRICE;
  const byPart = new Map(values.map((value) => [value.part, value]));
  const drawn = new Map();
  const drawOf = (part) => {
    if (drawn.has(part)) return drawn.get(part);
    const value = byPart.get(part);
    const one = value
      ? value.worth + value.worthError * normal(random) - price * (value.cost === null ? NEW_PART.cost * normal(random) : Math.log(value.cost) + value.costError * normal(random))
      : known.has(part) ? 0 : NEW_PART.worth * normal(random) - price * NEW_PART.cost * normal(random);
    drawn.set(part, one);
    return one;
  };
  let best = 0;
  let most = -Infinity;
  candidates.forEach((candidate, k) => {
    const sum = candidate.parts.reduce((total, part) => total + drawOf(part), 0);
    if (sum > most) {
      most = sum;
      best = k;
    }
  });
  return best;
}

/** Where the search keeps its state, from the repository's root. */
export const SEARCH_FILE = ".tmp/hub/frontier-search.json";

/** The value at dotted `path` of `config`, undefined where it has none; and whether the object it would be in is there. */
function at(config, path) {
  const words = path.split("."), parent = words.slice(0, -1).reduce((one, word) => one?.[word], config);
  return { held: !!parent && typeof parent === "object", value: parent?.[words.at(-1)] };
}

/** `config` with `value` at dotted `path` (null, left out), each object on the way copied. */
function setAt(config, path, value) {
  const [word, ...rest] = path.split(".");
  if (rest.length) return { ...config, [word]: setAt(config[word], rest.join("."), value) };
  const { [word]: _, ...others } = config;
  return value === null ? others : { ...others, [word]: value };
}

/** A setting's values in words: a number as written, one left out "none". */
const said = (value) => value === undefined || value === null ? "none" : String(value);

/** Whether `mind`'s chooser takes the `chooser.` setting at `path` (its kind's `keys`); every other setting is taken. */
function takes(mind, path) {
  const [first, key] = path.split(".");
  return first !== "chooser" || !!CHOOSERS[mind.chooser?.kind]?.keys[key];
}

/** Whether nothing of `mind` reads `setting`: one that only the tail reads, where the leaf is another kind. */
const idle = (setting, mind) => !!setting.tailRead && (mind.chooser?.leaf ?? "tail") !== "tail";

/**
 * **The fighter `c` plays as**, by id: `c` without the settings nothing of its Mind reads (`idle`).
 * Two configurations of one such id play every bout alike, so the search plays one, and draws the
 * changes of the two once.
 */
function playsAs(c) {
  const mind = mindOf(c);
  if (mind?.kind !== "option") return fighterId(c);
  const read = SETTINGS.filter((setting) => idle(setting, mind)).reduce((one, { path }) => setAt(one, path, null), mind);
  return fighterId({ ...c, mind: namedMind(read) });
}

/**
 * The values `setting` moves to from `mind`'s, one change each (`SETTINGS`); none where the object
 * it is in is not there, its chooser does not take it or its leaf does not read it.
 */
function movedValues(setting, mind) {
  const { held, value } = at(mind, setting.path);
  if (!held || !takes(mind, setting.path) || idle(setting, mind)) return [];
  if (setting.choices) return setting.choices.filter((one) => one !== (value ?? null));
  const [least, most] = setting.range, near = (x) => Math.round(x * 1e6) / 1e6;
  if (typeof value !== "number") return [least, most];
  return [near(value - setting.step), near(value + setting.step)].filter((x) => x >= least && x <= most);
}

/**
 * **`mind` with each other chooser offered** (`CHOOSERS`, not `offered: false`), each with the change
 * in words: the chooser's defaults, with the settings of `mind`'s chooser it takes kept.
 */
function chooserMoves(mind) {
  const from = mind.chooser ?? {};
  return Object.entries(CHOOSERS).filter(([kind, part]) => kind !== from.kind && partOffered(part)).map(([kind, part]) => {
    const kept = Object.fromEntries(Object.entries(from).filter(([key]) => key !== "kind" && part.keys[key]));
    return { change: `chooser ${said(from.kind)} → ${kind}`, mind: { ...mind, chooser: { ...kept, ...part.defaults } } };
  });
}

/** The skills `c`'s body holding its loadout, with its front foot, is offered, each `skill/variation`, by skill. */
const offersOf = (c) => skillsFor(bodyHolding(c));

/**
 * **Every configuration one change from `c`**, each with the change in words: a skill its body is
 * offered (`skillsFor`) added, one it holds dropped or swapped for another variation of its skill;
 * a setting of its Mind moved (`SETTINGS`) or its chooser another kind (`chooserMoves`), its mind then named as a preset where it is one's
 * (`namedMind`). Skills the body is not offered, held by its character, are left as they are; its
 * skills are kept in one order (its character's, then its offers'), so two ways to one set are one fighter.
 */
export function movesOf(c) {
  const offers = offersOf(c), held = new Set(c.skills);
  const order = [...characterNamed(modelCharacter(c.body)).skills, ...offers.flatMap(({ skill, variations }) => variations.map((v) => `${skill}/${v}`))];
  const withSkills = (skills, change) => ({ change, configuration: { ...c, skills: [...skills].sort((a, b) => order.indexOf(a) - order.indexOf(b)) } });
  const skills = offers.flatMap(({ skill, variations }) => variations.flatMap((variation) => {
    const name = `${skill}/${variation}`;
    if (!held.has(name)) return [withSkills([...c.skills, name], `+ ${name}`)];
    const others = variations.filter((other) => !held.has(`${skill}/${other}`));
    return [withSkills(c.skills.filter((one) => one !== name), `− ${name}`),
      ...others.map((other) => withSkills(c.skills.map((one) => one === name ? `${skill}/${other}` : one), `${name} → ${skill}/${other}`))];
  }));
  const mind = mindOf(c);
  if (mind?.kind !== "option") return skills;
  const settings = SETTINGS.flatMap((setting) => movedValues(setting, mind).map((value) => ({
    change: `${setting.path} ${said(at(mind, setting.path).value)} → ${said(value)}`,
    configuration: { ...c, mind: namedMind(setAt(mind, setting.path, value)) },
  })));
  const minds = [...chooserMoves(mind), ...dataMoves(mind)].map(({ change, mind: moved }) => ({ change, configuration: { ...c, mind: namedMind(moved) } }));
  return [...skills, ...settings, ...minds];
}

/**
 * **`mind` at each data version written since the one it reads** (`DATA_VERSIONS`, in the order they were), each with the
 * change in words: an older one would undo what other changes found, several at once. A version that changes nothing it
 * reads (`treeData`) is the same fighter in effect, and is left out.
 */
function dataMoves(mind) {
  const from = mind.data ?? null, reads = GAME.treeData(mind).join(), versions = Object.keys(DATA_VERSIONS);
  return versions.slice(versions.indexOf(from) + 1).map((version) => ({ change: `data ${said(from)} → ${said(version)}`, mind: { ...mind, data: version } }))
    .filter(({ mind: moved }) => GAME.treeData(moved).join() !== reads);
}

/** **The body `body` holding `loadout` as the game fields it**: its character's skills and the Mind it plays unless told otherwise (`defaultMind`), named as its preset. */
export const fielded = (body, loadout) => ({
  body, physique: {}, attributes: {}, loadout, skills: [...characterNamed(modelCharacter(body)).skills],
  mind: namedMind(defaultMind(body, { left: loadout[0], right: loadout[1] })),
});

/** The fighters `id` has met among the rated of `facts`, on the data each reads now (`fittedPool`), either side of a play. */
function metBy(facts, id) {
  return new Set(fittedPool(facts).games.flatMap(({ a, b }) => a === id ? [b] : b === id ? [a] : []));
}

/**
 * **A fresh panel for `id`** (`seed`, a draw of its own): up to `PANEL_SIZE` fighters of the era it
 * has not met, from the frontier of every body, those rated nearest its own rating beside the
 * opponents that ground the scale (`groundsOf`), filled where it holds too few from the other fighters rated, the
 * nearest it. `among` says whom it may hold.
 */
export function freshPanel(facts, id, seed, among = () => true) {
  const met = metBy(facts, id), ratings = ratingsOf(facts), near = ratings.get(id);
  // A rating of a fighter as it stood on data replaced since (`DATA_SINCE`) names none that can be played.
  const held = pool(facts).fighters, unmet = (fighter) => fighter !== id && !met.has(fighter) && held.has(fighter) && among(held.get(fighter));
  const front = frontierOf(facts, () => "").filter((e) => unmet(e.fighter)), on = new Set(front.map((e) => e.fighter));
  const first = panelOf(front, id, PANEL_SIZE, seed, near, groundsOf(facts).filter(unmet));
  const rest = [...ratings].filter(([fighter]) => unmet(fighter) && !on.has(fighter)).sort(([a], [b]) => a.localeCompare(b)).map(([fighter, rating]) => ({ fighter, rating }));
  return [...first, ...panelOf(rest, id, PANEL_SIZE - first.length, seed, near)];
}

/** Whether configuration `c` is of `one`'s body and loadout, its physique the body's own. */
const sameHolding = (c, one) => c.body === one.body && !Object.keys(c.physique).length && c.loadout.join() === one.loadout.join();

/** Why a search `asked` cannot start over the record `facts`, or null. */
function askedRefusal({ body, loadout, proposals, seed, from }, facts) {
  if (typeof body !== "string" || !isBodyModel(body)) return "body: a body model of the game's (\"man\")";
  if (!Array.isArray(loadout) || loadout.length !== 2 || !loadout.every((hand) => typeof hand === "string")) return "loadout: [left, right], as [\"empty\", \"empty\"]";
  if (!Number.isSafeInteger(proposals) || proposals < 1) return "proposals: how many fighters it plays at most, a whole number from 1";
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) return "seed: a 32-bit word";
  const start = fielded(body, loadout), refused = boutRefusal(start);
  if (refused) return `the game refuses the body as it fields it: ${refused}`;
  if (from === null) return null;
  const one = pool(facts).fighters.get(from);
  if (!one || !sameHolding(one, start) || mindOf(one)?.kind !== mindOf(start)?.kind) return "from: a fighter of the record of this body and loadout, its Mind of the kind the game fields";
  const unplayed = boutRefusal(one);
  return unplayed && `the game refuses ${from}: ${unplayed}`;
}

/**
 * **The frontier search over the record `facts`**, kept in `file`: proposing through `plays`
 * (`(configuration, opponents | null, by) => Promise<tried answer>`, the ratings workflow's), which
 * records each fighter and reads its compute before it answers; `now()`, the clock's time.
 */
export function frontierSearch({ file, facts, plays, now = () => new Date().toISOString() }) {
  let state = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null, loop = null;
  const save = () => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(state, null, 1)); };
  /** The fighters it proposes from: the frontier's of its body and loadout; asked `from` one, that one and those it found on the frontier. */
  function bases(all) {
    const front = frontierOf(all).filter((e) => sameHolding(e.configuration, state) && drawable(e.configuration)), { from = null } = state;
    const found = new Set(state.tried.filter((one) => one.joined).map((one) => one.fighter));
    const held = from === null ? front : [{ fighter: from, configuration: pool(all).fighters.get(from) }, ...front.filter((e) => e.fighter !== from && found.has(e.fighter))];
    return held.sort((a, b) => a.fighter.localeCompare(b.fighter));
  }
  const played = () => state.tried.filter((one) => one.kind === "proposal" && !one.refused).length;

  /** What the search does next: play a frontier fighter again, propose one, or end, with why. */
  function next() {
    const all = facts(), front = bases(all);
    // Played again once the era holds a whole panel it has not met: before that, a second play is a no-op, and it is proposed from.
    const again = front.find((e) => !state.confirmed.includes(e.fighter) && freshPanel(all, e.fighter, state.seed + 1 >>> 0, drawable).length >= PANEL_SIZE);
    if (again) return { kind: "again", fighter: again.fighter, configuration: again.configuration, change: "played again against a fresh panel" };
    if (played() >= state.proposals) return { end: `its budget: ${state.proposals} proposals played` };
    const entries = ofEra(all).filter((e) => e.type === "tried");
    const tried = new Set([...entries.flatMap((e) => [e.fighter, playsAs(e.configuration)]), ...state.tried.map((one) => one.fighter)]);
    const seed = fielded(state.body, state.loadout), id = fighterId(seed);
    if (!tried.has(id)) return { kind: "proposal", fighter: id, configuration: seed, from: null, change: `${state.body} as the game fields it` };
    // On an era with no frontier yet (its first fighter rated by no one), it proposes from that fighter. It searches the kind of
    // Mind the game fields: a frontier fighter of another kind (the no-op's), or one that never attacks (`passive`), is
    // there to ground the ratings, and chooses among no skills or settings of the search's.
    const kind = mindOf(seed)?.kind, ofKind = front.filter((e) => mindOf(e.configuration)?.kind === kind && !passive(e.configuration));
    const starts = ofKind.length ? ofKind : [{ fighter: id, configuration: seed }];
    // Each frontier fighter's changes not yet played; a fighter holding a variation being developed is not rated (`developing`),
    // so its bouts would be played for nothing; and one that has not landed is played by its own task alone, once looked at (`orderRefusal`).
    const unfinished = developing(all), seen = new Set(), open = starts.flatMap((from) => movesOf(from.configuration)
      .filter((move) => !tried.has(fighterId(move.configuration)) && !tried.has(playsAs(move.configuration))
        && !move.configuration.skills.some((variation) => unfinished.has(`${move.configuration.body} ${variation}`)) && !unlanded(all, move.configuration).length)
      .flatMap((move) => {
        const fighter = fighterId(move.configuration), as = playsAs(move.configuration);
        if (seen.has(as)) return [];
        seen.add(as);
        return [{ from, move, fighter, parts: partsOf(move.configuration) }];
      }));
    if (!open.length) return { end: "every configuration one change from the frontier played on this era" };
    // Of every change from the frontier not yet played, the one a draw of the part model makes the best (`thompsonPick`).
    const known = new Set([...fittedPool(all).fighters.values()].flatMap(partsOf));
    const { from, move, fighter } = open[thompsonPick(open, partValuesOf(all), known, randomStream(seedOf(state.seed, `${state.tried.length} thompson`)))];
    return { kind: "proposal", fighter, configuration: move.configuration, from: from.fighter, change: move.change };
  }

  /** Play `step` through the ratings workflow and log what it read: its rating, compute and place on the frontier. */
  async function play(step) {
    const began = Date.now(), opponents = step.kind === "again" ? freshPanel(facts(), step.fighter, state.seed + 1 >>> 0, drawable) : null;
    const entry = { at: now(), kind: step.kind, fighter: step.fighter, from: step.from ?? null, change: step.change };
    if (opponents && !opponents.length) {
      state.tried.push({ ...entry, read: "nothing played: it has met every fighter of the era" });
      state.confirmed.push(step.fighter);
      return save();
    }
    state.playing = { ...entry, since: entry.at };
    save();
    const answer = await plays(step.configuration, opponents, `${state.by} (frontier search)`);
    const all = facts(), rating = ratingsOf(all).get(step.fighter) ?? null, compute = computeOf(all).get(step.fighter) ?? null;
    const onFrontier = frontierOf(all).some((e) => e.fighter === step.fighter);
    state.playing = null;
    state.tried.push({ ...entry, seconds: Math.round((Date.now() - began) / 1000),
      ...answer.refused ? { refused: answer.refused } : answer.failed ? { failed: answer.failed }
        : { opponents: Object.keys(answer.games ?? {}), rating, compute, onFrontier, ...(step.kind === "proposal" ? { joined: onFrontier } : {}) } });
    if (step.kind === "again") state.confirmed.push(step.fighter);
    if (answer.failed) state.ended = { at: now(), why: `${step.fighter}'s bouts failed: ${answer.failed}` };
    save();
  }

  /** Propose and play until the search ends; one loop at a time (`loop`, null while none plays). */
  function searchOn() {
    loop ??= searching().finally(() => { loop = null; });
  }
  async function searching() {
    try {
      while (state && !state.ended) {
        if (state.stopping) { state.ended = { at: now(), why: `stopped by ${state.stopping.by}` }; save(); break; }
        const step = next();
        if (step.end) { state.ended = { at: now(), why: step.end }; save(); break; }
        await play(step);
      }
    } catch (error) {
      state.playing = null;
      state.ended = { at: now(), why: `it stopped: ${error.message ?? error}` };
      save();
    }
  }

  /** What the search is doing, what it tried and what each read; with how many it played of its budget and their mean seconds. */
  function shown() {
    if (!state) return { search: null, start: "POST /frontier/search { by, body, loadout, proposals, seed, from }" };
    const timed = state.tried.filter((one) => one.seconds !== undefined && !one.refused);
    return { ...state, running: loop !== null, played: played(), meanSeconds: timed.length ? Math.round(timed.reduce((sum, one) => sum + one.seconds, 0) / timed.length) : null };
  }

  return {
    shown,
    /** Start a search `asked` (`{ by, body, loadout, proposals, seed, from }`): refused while one goes on; an ended one is kept beside, named by when it began. */
    start(asked) {
      if (state && !state.ended) return { status: 409, body: { error: `a search by ${state.by} goes on since ${state.since}: DELETE /frontier/search { by } stops it after the fighter in play` } };
      const one = { by: asked.by, body: asked.body, loadout: asked.loadout ?? ["empty", "empty"], proposals: asked.proposals, seed: asked.seed ?? 0, from: asked.from ?? null };
      const refused = askedRefusal(one, facts());
      if (refused) return { status: 400, body: { error: refused } };
      if (state) renameSync(file, file.replace(/\.json$/, `-${state.since.replaceAll(":", "-")}.json`));
      state = { ...one, since: now(), confirmed: [], tried: [], playing: null, stopping: null, ended: null };
      save();
      searchOn();
      return { status: 202, body: { searching: shown(), then: "GET /frontier/search" } };
    },
    /** Stop the search after the fighter in play, at once where none plays (a restart stopped it): none goes on, a 409. */
    stop(by) {
      if (!state || state.ended) return { status: 409, body: { error: "no search goes on" } };
      state.stopping = { by, since: now() };
      if (loop === null) state.ended = { at: now(), why: `stopped by ${by}` };
      save();
      return { status: 200, body: shown() };
    },
    /** Go on with a search a restart stopped (`POST /resume`): whether there was one to go on with. */
    resume() {
      if (!state || state.ended || loop !== null) return false;
      state.playing = null;
      searchOn();
      return true;
    },
    /** Its loop's end: resolved once it no longer plays. */
    settled: () => loop ?? Promise.resolve(),
  };
}

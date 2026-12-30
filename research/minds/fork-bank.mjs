/**
 * **The forked record's forks** (its steps 2 and 3): each state of a matchup's bank (`bank.mjs`)
 * forked once for each Option on offer there, under each of the same nudges, and what each Option
 * did measured to its exit.
 *
 *   node research/minds/fork-bank.mjs <entrant> [<entrant>] [--bank <sha>] [--skill <skill/variation> [--keep <skill/variation,...>]] [--only <regex>] [--pick] [--before <s>] [--cap 6] [--until 3] [--nudges 4] [--nudge 0.5] [--states N] [--total N] [--horizon H] [--moments <game>] [--points <file.json>] [--workers N]
 *
 * It forks the matchup's newest bank, or the one made at `--bank` (`bankFor`), on the game in
 * hand: each line names the game it was forked on (`gameCommit`), so it refuses with what the game
 * computes from changed and not committed (`gameChanged`).
 * Each state is loaded from its save and forked once for each Option the side had on offer there
 * (its key: its place in the Mind's Options and its target) under each of `--nudges` nudges of
 * `--nudge` N s (`nudgesOf`, the same for every Option of the state, rule 5). The side's Mind
 * takes that Option at its first decision and holds it, an open one for `--until` s (a hold at range
 * deals nothing its first second and as priced over three, its foe walking in); the other
 * decides as it always does. The fork stops where the Option's run ends, or `--cap` s on
 * (`rollout`'s `measure`).
 *
 * Its rows are a line a state in the bank's `runs.jsonl`: the state (its bout's key, side, time and
 * save), the settings (what a measured run is, `MEASURE`, among them: a state is forked again, and
 * read, only under the measure in hand), and each fork's key, name, nudge, whether it was taken, what its model
 * predicted at that decision and what it did (`rollout`'s `predicted` and `run`). A state is forked
 * under nudges it has no line of on the game in hand, so a run stopped by its PID goes on when run
 * again, a change to the game forks the bank afresh beside the old lines, and more nudges are
 * added by asking for more. `--states` forks only that many states more, in an order
 * drawn once, so any first few are spread over the bank. Its price is said from its first batch:
 * forks a state, worker-seconds a fork and a state, and states a night (8 h) on this machine's
 * workers. It fails where a state's forks did not all start on the bank's poses.
 *
 * With `--skill` (a skill added), the side's character holds that variation in place of its own
 * of the skill, as an entrant's `+skill/variation` does (`withVariations`; a skill it does not
 * hold at all, added), one it does not hold (`DuelRecipe.skills`), beside those of its own `--keep`
 * names (a fighter of two punches read without one goes on holding the other), and only its Options are forked: each Option
 * on offer at the state's first decision whose name is the skill's (`skill/variation`), found by
 * name (`rollout`'s `option.name`), since a skill added moves every Option's place; nothing else
 * is forked again. A save carries its Mind's memory, kept by its Options' places, so the Mind that
 * holds the skill starts cold at the state (`Duel.load`). What that costs a run is forked beside
 * them: the state's own pick under the skill added, cold, and as the bank played it, warm (its
 * line's `warm`), under the same nudges; a pick of another variation of the skill, whose name the
 * skill moves, is not. Its lines say the skill (`added`) and how many Options the cold Mind had on
 * offer (`offered`), and are read apart from the bank's own (`runsOf`); the price says the skill's
 * Options a state against the state's own.
 *
 * With two entrants, the skill added is the first's: only the states its side decided are forked
 * (the state's bout key, `keyOf`, names the entrant on each side), the second deciding as it does.
 *
 * With `--only`, only the Options whose names match it are forked, at the states where one is on
 * offer: an Option the Mind's own play seldom takes is measured without forking the rest again (the
 * roll from the back, whose tries the record has too few of). Its lines say it (`only`), and a
 * state forked whole is forked whole again beside them.
 *
 * With `--pick`, only the Option the state's own Mind took there (its line's `pick`) is forked, at
 * the states where it took one: what the Mind's choices bring held to their exit, against what it
 * priced them at, without the selection that lets a choice go when its next look prefers another.
 * Its lines say it (`picked`), and are read beside the rest as `--only`'s are.
 *
 * With `--on` H, each fork plays on past its Option's exit to H s from the state, the same clock
 * for all, its Mind deciding as it always does from the exit, and keeps the two bars there (`end`)
 * and each blow till then (`blows`) beside its run; and beside them, under each nudge, the state's
 * Mind left free from the start (`free`), which every choice is read against: a held Option is not
 * let go for a better one, as the Mind's own is. Of the first entrant's states where its Mind began
 * an Option: one running on was chosen before. H stands in the cap's place, and its lines say it
 * (`on`).
 *
 * With `--rival` (with `--on`), another Mind of the same Options is asked too, at each of the first
 * entrant's states where a strike is on offer, whatever its own Mind did there (`--rival` an
 * entrant, one that differs in what it predicts with, say): each Mind's first decision from the
 * save as it stood, both starting fresh, and only where the two begin different strikes are those
 * two forked, the state's own Mind playing on from the exit of each. A strike and a walk run
 * together, so what each takes is the strike of the set it makes, not the choice it makes first. So
 * what one's predictions choose is read against the other's where they choose, under the same
 * nudges, and nothing is forked where they agree. Its `--states` counts the states where they part,
 * and its lines say the rival (`rival`), what each took (`took`: the state's Mind's, then the
 * rival's) and what each had on offer, priced (`asked`, `pricedOf`), under its own seed and then
 * under others (`SEEDS`): how much of a choice is the luck of which ends its search drew.
 *
 * With `--horizon` H (with `--skill`), a fork is not an Option's run but the fight from there,
 * whether holding the skill makes it better: at each state where one of the skill's Options is on
 * offer, or at every state where the skill makes no Option (`optionless`: balance), the side's Mind holding the skill (`free`) and the bank's own Mind, not holding it
 * (`without`), each decide as they always do, the foe as it does, for H s (`rollout` without an
 * Option), both starting fresh from the save (`cold`), under the same nudges; each fork keeps the
 * two bars at its end (`end`: its side's and its foe's; the forks of a state start from one save,
 * so their ends compare), each wound dealt meanwhile (`rollout`'s `blows`), each choice its side's
 * Mind began (`picks`: when, s from the fork, its Option's kind and its name, `rollout`'s tally: what
 * the two Minds did after a first decision they share, and how often each began again), and the one
 * holding it how often it began the skill's Options (`began`), what a reading says of why it wins
 * or loses (`fight-reading.mjs`). Where the Mind holding the skill does not take it, the two play alike. A
 * fork held to its Option's end would read a walk to a strike's window and not the blow after it;
 * a Mind forced to the skill's Option says nothing of whether the Mind is right to take it where it
 * does (it took the head punch's own at 48 of 85 states); and the state's own pick is no
 * comparison, a cold Mind seldom having on offer the walk a warm one took (173 of the head
 * punch's 400). Its lines go to `fights.jsonl` beside `runs.jsonl`, whose readers read measured runs, and say it
 * (`horizon`) in place of the measure, the cap and the hold. Its `--states` counts the states it
 * forks, those where the skill is on offer: a state where it is not is kept as looked at and not
 * looked at again, so a matchup where it never is (a body that falls limp) costs a look at each
 * state once and nothing after. With `--total`, it forks none past that many states read on the game
 * in hand, those forked before among them: a reading that decides once at that many is not read
 * again until it passes. Its last line says how many it forked (`{ forked }`: the states looked at,
 * those forked, those read in all, whether it looked at every state it could, `exhausted`, and
 * whether the skill makes no Option, `optionless`).
 * Beside them, why the two fights part: a line a state forked on the game in hand in the bank's
 * `offers.jsonl`, written once a game, of the first decision each Mind makes from the save as it
 * stood (no nudge), starting as its forks do: what the Mind holding the skill had on offer, each
 * Option's name, its worth as the selection compared them and its first step as the search priced
 * it (`rollout`'s `terms`: open, seconds, dealt, taken), the best first, and the one it took
 * (`held`: `offered`, `took`), and the same of the Mind not holding it (`without`).
 *
 * With `--moments` G (with `--skill` and `--horizon`), the moments of the fights read on game G
 * are played by themselves on the code in hand: of the forks G's Mind holding the skill played
 * (its lines of `fights.jsonl`), those where it ran the skill with a span of the fork left
 * (`firstRunOf`, `SPAN`, `fight-runs.mjs`), each played again from its save under its nudge, and
 * no further than that span past G's first run of it: a fork is one state under one nudge, so
 * each is one moment G met, met again by the code in hand, whatever it does there. A fork G never
 * ran the skill in has no moment to set one beside, and the fork not holding the skill is not the
 * code's to move. Its last line is each fork's value over G's window, read as a whole fork's is
 * (`{ moments: { firstRuns } }`, `firstRunsOf` beside G's lines; where the runs begun at G's moment landed beside G's own, `landed`, `landedOf`) and named the same, so on G
 * itself it says what G's whole forks said, name by name; and in how many the code in hand came
 * to G's first run by G's own picks (`same`: the others it ran at another time, or not). It
 * writes no line: it names no game, and so plays a tree not committed too, what a change is
 * tried on before its fights are read.
 *
 * With `--points` F (with `--moments`), each moment is played with the Mind's Option of the skill
 * added configured as one of F's points, each moment's drawn from its name: F is a list, each
 * point what it sets on that Option's config over its own, part by part and key by key (its
 * `skill`: a research `tuning`, given its record's network where it names none, so a point moves its
 * settings and keeps its steer; its `aim`).
 * A moment's value is then its point's, so one playing of the moments reads many settings at
 * once, each at a share of them. Its last line names each moment's point (`points`, by its
 * place in F). A point setting nothing plays what no points play.
 *
 * With `--before`, only the states at most that many seconds into their bout are forked: with
 * `--nudge 0 --nudges 1`, a bout's first decision as it stood, both bodies still, where every
 * nudge moves them (the staggered walk from a stand).
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { deserialize } from "node:v8";
import { gunzipSync } from "node:zlib";
import { defaultLanes } from "../../scripts/lanes.mjs";
import { commitOf } from "../../scripts/build-identity.mjs";
import { rolloutPool } from "../rollout-pool.mjs";
import { MEASURE, nudgesOf } from "../rollouts.mjs";
import { firstRunOf, firstRunsOf, landedOf, passesOf, SPAN } from "../skills/fight-runs.mjs";
import { recordOf } from "../skills/skill-records.mjs";
import { entrantsOf } from "./entrants.mjs";
import { bankFor, gameChanged, gameCommit, gameOf, jsonLinesOf } from "./record.mjs";

const USAGE = "usage: node research/minds/fork-bank.mjs <entrant> [<entrant>] [--bank <sha>] [--skill <skill/variation> [--keep <skill/variation,...>]] [--only <regex>] [--pick] [--before <s>] [--cap 6] [--until 3] [--nudges 4] [--nudge 0.5] [--on H [--rival <entrant>]] [--states N] [--total N] [--horizon H] [--moments <game>] [--points <file.json>] [--workers N]";
const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: {
  cap: { type: "string", default: "6" }, on: { type: "string" }, rival: { type: "string" }, until: { type: "string", default: "3" }, nudges: { type: "string", default: "4" }, nudge: { type: "string", default: "0.5" },
  bank: { type: "string" }, skill: { type: "string" }, keep: { type: "string", default: "" }, only: { type: "string" }, pick: { type: "boolean", default: false }, before: { type: "string" }, states: { type: "string" }, total: { type: "string" }, horizon: { type: "string" }, moments: { type: "string" }, points: { type: "string" }, workers: { type: "string" },
} });
if (positionals.length < 1 || positionals.length > 2) { console.error(USAGE); process.exit(1); }
const on = flags.on === undefined ? null : Number(flags.on), cap = on ?? Number(flags.cap), until = Number(flags.until), nudges = Number(flags.nudges), nudge = Number(flags.nudge);
const horizon = flags.horizon === undefined ? null : Number(flags.horizon), moments = flags.moments ?? null;
const lanes = flags.workers ? Number(flags.workers) : defaultLanes(), HZ = 120;

await import("../../tests/harness/preload-data.mjs");
const { EVALUATIONS } = await import("../../src/app/node/evaluation.ts");
const { DEFAULT_ENGINE } = await import("../../src/core/physics/engines.ts");
const { modelHolding, modelSpec } = await import("../../src/core/bodies/models.ts");
const { loadoutKey } = await import("../../src/core/bodies/items/carried.ts");
const { modelLoadout } = await import("../../src/game/model-loadouts.ts");
const { SIDES } = await import("../../src/game/arena/duel.ts");
const { partLookup } = await import("../../src/app/catalog.ts");
const { optionsOf } = await import("../../src/minds/option/assembly/config.ts");
const { skillsOf } = await import("../../src/minds/option/assembly/skills.ts");
const { withVariations } = await import("../../src/core/bodies/spec/body.ts");

const game = gameCommit(), changed = gameChanged(), at = commitOf();
if (changed.length && moments === null) throw new Error(`each fork names the game it was forked on: commit ${changed.join(", ")} first`);
const tournament = EVALUATIONS.tournament, entrants = entrantsOf(tournament, positionals).map((one) => one.id);
/** The Mind asked beside the state's own (`--rival`), null none: `id`, its entrant's, and `mind`, its configuration. */
const rival = flags.rival === undefined ? null : entrantsOf(tournament, [flags.rival]).map(({ id, value }) => ({ id, mind: value.mind }))[0];
const folder = bankFor([entrants[0], entrants[1] ?? entrants[0]], flags.bank), commit = basename(folder), index = join(folder, "bank.jsonl"), out = join(folder, horizon === null ? "runs.jsonl" : "fights.jsonl");
if (!existsSync(index)) throw new Error(`no bank of this matchup at ${commit}: node research/minds/bank.mjs first`);
const states = readFileSync(index, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)).filter((state) => !state.none);
const lost = states.filter((state) => !existsSync(join(folder, state.file))).length;
if (lost) throw new Error(`${lost} of the bank's ${states.length} saves are gone (npm run clean deletes the oldest banks' saves past their budget): bank the matchup again`);
/** The entrant whose side decided at `state`: its bout key's (`keyOf`) left or right. */
const deciderOf = (state) => state.key.split("/").slice(2).join("/").replace(/ exploring d+$/, "").split(" v ")[state.side === "left" ? 0 : 1];
const added = flags.skill ?? null, keep = flags.keep.split(",").filter(Boolean), only = flags.only ?? null, picked = flags.pick, named = only === null ? () => true : ((pattern) => (name) => pattern.test(name))(new RegExp(only));
if (picked && added !== null) throw new Error("--pick forks the bank's own Options, not a skill added's");
/**
 * Whether an Option's `name` says `skill`, as a whole word and no other variation of it. An
 * Option says its skill with its variation; a strike of a body holding one variation of its
 * skill says the skill alone (`strikeSkills`, `src/minds/option/options/strike-kinds.ts`), and
 * the walk to its window says it the same way. So the low kick's Options, on a body holding
 * `low-kick/swing` alone, are "low-kick foot.right" and "run to low-kick foot.right's window":
 * none says "low-kick/swing". And "kick" is not said by "low-kick foot.right", nor
 * "straight-punch/head" by "straight-punch/moving hand.left". Its hyphens may be said as
 * spaces: `back-step`'s Option is "back step".
 */
const says = (skill, variation) => ((word) => (name) => word.test(name))(new RegExp(`(?<![a-z/-])${skill.replaceAll("-", "[ -]")}(?:/${variation})?(?![a-z/-])`));
/** Whether an Option is the skill added's, by its name (`says`), and whether it is of the added skill at all, whatever its variation. */
const [ofAdded, ofKin] = added === null ? [() => false, () => false] : [says(...added.split("/")), says(added.split("/")[0], "[a-z-]+")];
if (on !== null && (added !== null || only !== null || picked)) throw new Error("--on reads every Option on offer: without --skill, --only or --pick");
if (rival !== null && on === null) throw new Error("--rival is read on to one clock: --on");
if (horizon !== null && (added === null || only !== null)) throw new Error("--horizon reads a skill added in fights: --skill, without --only");
if (moments !== null && horizon === null) throw new Error("--moments plays the moments of a fight reading: --skill and --horizon, as it was read");
const points = flags.points === undefined ? null : JSON.parse(readFileSync(flags.points, "utf8"));
if (points !== null && (moments === null || !Array.isArray(points) || !points.length)) throw new Error("--points sets the skill added's Option at each moment: --moments, and a list of what each point sets");
/** Whether `state`'s Option at place `i` and `target`, named `name`, is forked: one `--only` names, and with `--pick` the one its Mind took. */
const matches = (name, state, i, target) => named(name) && (!picked || state.pick !== undefined && state.pick !== null && state.pick[0] === i && state.pick[1] === target);
const keeping = keep.length ? { keep } : {}, keeps = (line) => (line.keep ?? []).join() === keep.join();
const settings = horizon !== null ? { horizon, nudge, added, ...keeping, against: "without" } : { measure: MEASURE, cap, until, nudge, ...added ? { added } : {}, ...keeping, ...only === null ? {} : { only }, ...picked ? { picked } : {}, ...on === null ? {} : { on }, ...rival === null ? {} : { rival: rival.id } };
if (added !== null && !/^[a-z][a-z-]*\/[a-z][a-z-]*$/.test(added)) throw new Error(`--skill ${added}: a skill/variation`);
const same = (line) => keeps(line) && (line.rival ?? null) === (rival?.id ?? null) && (horizon !== null ? gameOf(line, commit) === game && line.horizon === horizon && line.nudge === nudge && line.added === added && line.against === "without" : gameOf(line, commit) === game && line.measure === MEASURE && line.cap === cap && line.until === until && line.nudge === nudge && (line.added ?? null) === added && (line.only ?? null) === only && (line.picked ?? false) === picked && (line.on ?? null) === on);
// Each state's nudges forked so far, and under `--horizon` the states the skill was on offer at (`had`).
const done = new Map(), had = new Set();
if (existsSync(out)) for (const line of jsonLinesOf(out)) if (same(line)) {
  done.set(line.file, Math.max(done.get(line.file) ?? 0, line.trials[1]));
  if (line.free?.length) had.add(line.file);
}
// In an order drawn from the saves' names, so the first states forked are spread over the bank's bouts and times.
const drawn = (name) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const before = flags.before === undefined ? Infinity : Number(flags.before);
const wanted = Math.min(flags.states === undefined ? Infinity : Number(flags.states), flags.total === undefined ? Infinity : Math.max(0, Number(flags.total) - had.size));
/** Whether `state`'s Mind began an Option there: took one that did not run on to it. */
const begins = (state) => !!state.pick && !(state.running ?? []).some(([i, target]) => i === state.pick[0] && target === state.pick[1]);
/** Whether a strike is on offer at `state`: where a rival is asked, for both Minds are asked there afresh. */
const strikes = (state) => state.offered.some(([, , , kind]) => kind === "strike");
const todo = states.filter((state) => state.time <= before && (on === null || deciderOf(state) === entrants[0] && (rival ? strikes(state) : begins(state))) && (done.get(state.file) ?? 0) < nudges && (added === null || deciderOf(state) === entrants[0]) && (added !== null || state.offered.some(([i, target, name]) => matches(name, state, i, target)))).sort((a, b) => drawn(a.file) - drawn(b.file))
  .slice(0, horizon === null && rival === null ? wanted : Infinity);
if (moments === null) console.log(`forks of the bank made at ${commit}, on the game at ${game}${added ? `, ${added} added` : ""}: ${states.length} states, ${todo.length} to fork under nudges to ${nudges}; ${horizon !== null ? `each the fight for ${horizon} s from its Option` : `each Option to its exit or ${cap} s, an open one held ${until} s`}, ${nudge} N s, on ${lanes} workers`);

/**
 * `mind` with its Option of the skill added set by `point`: each part of the Option's config the
 * point names, key by key over the Option's own. The Option is the one naming the skill's
 * variation, else the one of its skill naming none (as a drill's subject is tuned, `withTuning`).
 * A tuning naming no network is given its record's on `model` (`steerOf`): a research tuning's
 * own is the only one read (`tunedNetwork`), and a point moves settings, not the steer.
 */
function mindWith(mind, point, model, loadout) {
  const [kind, variation] = added.split("/"), options = optionsOf(mind, partLookup), ofSkill = options.filter((option) => option.skill?.kind === kind);
  const named = ofSkill.filter((option) => option.skill.variation === variation), chosen = named.length ? named : ofSkill.filter((option) => option.skill.variation === undefined);
  if (chosen.length !== 1) throw new Error(`the Mind has ${chosen.length} Options of ${added}, not one`);
  const steer = steerOf(model, loadout), tuned = (set) => set.tuning && !("network" in set.tuning) && steer ? { ...set, tuning: { ...set.tuning, network: steer } } : set;
  return { ...mind, options: options.map((option) => option === chosen[0] ? { ...option, ...Object.fromEntries(Object.entries(point).map(([part, set]) => [part, { ...option[part], ...(part === "skill" ? tuned(set) : set) }])) } : option) };
}
/** The network the skill added's record steers `model`'s body by, holding `loadout`, or none: read once a body and a loadout. */
const steers = new Map(), steerOf = (model, loadout) => { const body = modelSpec(model).model, key = `${body} ${loadoutKey(loadout)}`; return steers.get(key) ?? steers.set(key, recordOf(added, modelHolding(model, loadout))?.network ?? null).get(key); };

/** The recipe `state`'s side plays under in its forks: the save's, its character also holding the skill added where one is, its Mind's Option of it set by `point` where one is given (`mindWith`). */
function recipeOf(save, state, point = null) {
  if (!added) return save.recipe;
  const own = save.recipe.skills?.[state.side] ?? modelSpec(save.recipe[state.side]).skills;
  if (own.includes(added)) throw new Error(`the ${state.side} side already holds ${added}`);
  const recipe = { ...save.recipe, skills: { ...save.recipe.skills, [state.side]: withVariations(own, [added, ...keep]) } };
  if (point === null) return recipe;
  if (!recipe.minds?.[state.side]) throw new Error("--points sets an Option of the Mind the save's recipe names: this one names none");
  return { ...recipe, minds: { ...recipe.minds, [state.side]: mindWith(recipe.minds[state.side], point, recipe[state.side], recipe.loadouts?.[state.side] ?? modelLoadout(recipe[state.side])) } };
}

/**
 * Whether the skill added makes no Option of `recipe`'s `side`'s Mind (balance, under every
 * walk and blow): it acts at every state, so under `--horizon` every state is read, where a skill
 * the Mind chooses is read where it is on offer. An Option names its skill in its config, or by its
 * part alone (`skillsOf`: a back step). A side whose recipe names no Mind is read as one whose skill
 * is chosen.
 */
const optionless = (recipe, side) => {
  const mind = recipe.minds?.[side], kind = added.split("/")[0];
  if (!mind) return false;
  const options = optionsOf(mind, partLookup), spec = { ...modelSpec(recipe[side]), skills: recipe.skills[side] };
  return !options.some((option) => option.skill?.kind === kind) && !skillsOf(partLookup, spec, options).executors.some((executor) => executor.kind === kind);
};

/** A fork of `state` from `save` under `recipe` and its `trial`th nudge, taking `option` (`rollout`'s) and measuring its run. */
const forkOf = (state, save, recipe, trial, option) => ({ recipe, save, fresh: recipe !== save.recipe, from: state.from, steps: Math.round((horizon ?? cap) * HZ), engine: EVALUATIONS.tournament.protocols[state.protocol].engine ?? DEFAULT_ENGINE,
  nudges: nudgesOf(state.from, trial, nudge), option: { side: state.side, ...option, ...horizon === null ? { measure: { until, on: on !== null } } : {} }, ...on === null ? {} : { blows: true } });

/** A fork of `state` from `save` under `recipe` to the first decision its side makes, none taken (`rollout`'s `option.offers`): its Mind fresh from the save, as a fight fork's is (`cold`, the side, where the recipe is the save's own). */
const offersOf = (state, save, recipe, cold) => ({ recipe, save, fresh: true, ...cold === null ? {} : { cold }, from: state.from, steps: Math.round(cap * HZ),
  engine: EVALUATIONS.tournament.protocols[state.protocol].engine ?? DEFAULT_ENGINE, option: { side: state.side, offers: true } });

/** The strike of the set a Mind made at the decision `row` stopped at (`offersOf`), its key; null where it began none. */
const strikeOf = (row) => row.chose?.set?.find(([, kind]) => kind === "strike")?.[0] ?? null;

/** What a Mind had on offer at the decision `row` stopped at (`offersOf`): each Option's name, worth and terms (`rollout`'s), the best first, and the strike it began, null for none; null where it made no decision. */
const pricedOf = (row) => row.chose && { took: row.chose.offered.find(([i, target]) => `${i}:${target}` === strikeOf(row))?.[2] ?? null,
  offered: row.chose.offered.map(([, , name], k) => [name, row.chose.worths[k], row.chose.terms[k]]) };

/** The recipe `state`'s side plays the rival's Mind under: the save's, its Options the state's own Mind's. */
function rivalOf(save, state) {
  const own = save.recipe.minds?.[state.side], of = (mind) => JSON.stringify(optionsOf(mind, partLookup));
  if (!own || of(own) !== of(rival.mind)) throw new Error(`--rival ${rival.id}: its Options are not the ones the ${state.side} side of ${state.key} chooses among`);
  return { ...save.recipe, minds: { ...save.recipe.minds, [state.side]: rival.mind } };
}

/** The seeds each Mind is asked under beside a rival: the bout's own, then so many past it. */
const SEEDS = Object.freeze([0, 1, 2, 3, 4]);

/** **What the state's own Mind and the rival have on offer and strike with at each of `batch`'s states** (`pricedOf`), each fresh from the save as it stood, a row a seed (`SEEDS`). */
async function askedAt(batch) {
  const jobs = batch.flatMap(({ state, save }) => [save.recipe, rivalOf(save, state)].flatMap((recipe) => SEEDS.map((past) =>
    offersOf(state, save, past ? { ...recipe, seed: (recipe.seed ?? 0) + past >>> 0 } : recipe, state.side))));
  const rows = await pool.run(jobs), of = (s, mind) => SEEDS.map((_, k) => rows[(2 * s + mind) * SEEDS.length + k]);
  return batch.map((_, s) => [0, 1].map((mind) => ({ took: strikeOf(of(s, mind)[0]), asked: of(s, mind).map(pricedOf) })));
}

/**
 * **The skill added's Options at each of `batch`'s states**: how many Options are on offer at the
 * state's first decision, the Mind holding the skill, and the names of the skill's among them
 * (`rollout`'s `option.offers`).
 */
async function addedAt(batch) {
  const rows = await pool.run(batch.map(({ state, save, recipe }) => offersOf(state, save, recipe, null)));
  return rows.map((row) => {
    const offered = row.chose?.offered ?? [];
    return { offered: offered.length, names: offered.filter(([, , name]) => ofAdded(name) && named(name)).map(([, , name]) => name) };
  });
}

/** A fork's row as a line keeps it: its key (as its Mind's Options placed it), name and nudge, and what became of it; with its picks, where the rollout kept them, each one's nearest pass to the foe's head (`passes`, `rollout`'s, one a pick). */
const forkRow = ({ key, name, trial, without = false }, row, side) => ({ key: key ?? row.chose?.key ?? null, name, trial, chose: row.chose, steps: row.steps - row.from,
  verdict: row.verdict, ...horizon === null && row.run !== undefined ? { predicted: row.predicted, run: row.run } : {},
  ...horizon === null && on === null ? {} : { end: { own: row.bars[SIDES.indexOf(side)], foe: row.bars[1 - SIDES.indexOf(side)] },
    ...row.begun ? { picks: row.begun.map(([time, kind, name]) => [+(time - row.from / HZ).toFixed(2), kind, name]) } : {}, ...row.passes ? { passes: row.passes } : {},
    ...row.begun && !without ? { began: row.begun.filter(([, , name]) => ofAdded(name)).length } : {}, blows: row.blows } });

// The moments of game `moments`'s fights, by themselves (`--moments`): nothing written, and nothing below run.
if (moments !== null) {
  const read = existsSync(out) ? [...jsonLinesOf(out)].filter((line) => keeps(line) && gameOf(line, commit) === moments && line.horizon === horizon && line.nudge === nudge && line.added === added && line.against === "without") : [];
  const saved = new Map(states.map((state) => [state.file, state]));
  const asked = read.flatMap((line) => (line.free ?? []).flatMap((fork) => { const first = firstRunOf(fork, added, horizon); return first ? [{ state: saved.get(line.file), trial: fork.trial, first, picks: fork.picks }] : []; }));
  if (!asked.length) throw new Error(`no fork of the bank made at ${commit}, on the game at ${moments}, ran ${added} with ${SPAN} s of its ${horizon} s left: read it in fights first`);
  // A moment's point from its name, mixed through: a name's last letter is its nudge, which the draw's low bits alone would follow.
  const mixed = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };
  if (points) for (const one of asked) one.point = mixed(drawn(`${one.state.file} ${one.trial}`)) % points.length;
  const pool = rolloutPool(lanes), began = performance.now(), lines = new Map(), upTo = (picks, at) => JSON.stringify(picks.slice(0, at + 1));
  let astray = 0, same = 0;
  try {
    // Batches long enough that a worker waits on the batch's last fork for little of it: at 4 forks a worker they waited a tenth of the first reading (2026-12-07).
    for (let b = 0; b < asked.length; b += lanes * 16) {
      const batch = asked.slice(b, b + lanes * 16), saves = new Map();
      // Each to the end of its window, two steps over: a wound's time is kept to a tenth of a millisecond, a pick's to a hundredth of a second.
      const rows = await pool.run(batch.map(({ state, trial, first, point }) => {
        const save = saves.get(state.file) ?? saves.set(state.file, deserialize(gunzipSync(readFileSync(join(folder, state.file))))).get(state.file);
        return { ...forkOf(state, save, recipeOf(save, state, points && points[point]), trial, {}), steps: Math.ceil((first.t + SPAN) * HZ) + 2, option: null, tally: state.side, blows: true };
      }));
      batch.forEach(({ state, trial, first, picks }, k) => {
        if (rows[k].at !== state.at) astray++;
        const line = lines.get(state.file) ?? lines.set(state.file, { file: state.file, side: state.side, free: [] }).get(state.file);
        // Read as a whole fork's line is: through the rounding its line is written with.
        const row = JSON.parse(JSON.stringify(forkRow({ name: null, trial }, rows[k], state.side), round));
        if (upTo(row.picks ?? [], first.at) === upTo(picks, first.at)) same++;
        line.free.push(row);
      });
      console.log(`${Math.min(asked.length, b + batch.length)} of ${asked.length} moments, ${((performance.now() - began) / 60000).toFixed(1)} min`);
    }
  } finally { await pool.close(); }
  const firstRuns = firstRunsOf([...lines.values()], added, horizon, read), played = Object.keys(firstRuns).length, landed = landedOf([...lines.values()], added, horizon, read);
  console.log(`the moments of the fights read on the game at ${moments}, of the bank made at ${commit}, on the code in hand: ${asked.length} forks it ran ${added} in played to ${SPAN} s past that first run, ${played} read, ${same} come to by the same picks; ${astray} not started on the bank's poses; ${((performance.now() - began) / 60000).toFixed(1)} min on ${lanes} workers`);
  console.log(JSON.stringify({ moments: { bank: commit, of: moments, horizon, asked: asked.length, read: played, same, landed, firstRuns, passes: passesOf([...lines.values()], added, horizon, read), ...points ? { points: Object.fromEntries(asked.map(({ state, trial, point }) => [`${state.file} ${trial}`, point])) } : {} } }));
  process.exit(astray ? 1 : 0);
}

const pool = rolloutPool(lanes), began = performance.now();
let forked = 0, statesForked = 0, read = 0, failed = 0, taken = 0, refused = 0, cut = 0;
const now = new Set();
try {
  // Batches of states, so a state's line is written whole and the price is said early.
  for (let b = 0; b < todo.length && read < wanted; b += lanes) {
    const batch = todo.slice(b, b + lanes).map((state) => {
      const save = deserialize(gunzipSync(readFileSync(join(folder, state.file)))), first = done.get(state.file) ?? 0;
      return { state, save, recipe: recipeOf(save, state), trials: Array.from({ length: nudges - first }, (_, k) => first + k) };
    }), from = performance.now();
    const skill = added ? await addedAt(batch) : null, asks = rival ? await askedAt(batch) : null, took = asks && asks.map((two) => two.map((one) => one.took));
    /** Whether the two Minds asked at the batch's `s`th state began different strikes, both one: with no rival, every state is forked. */
    const parts = (s) => !took || took[s].every(Boolean) && took[s][0] !== took[s][1];
    // Each fork: its state's place in the batch, its nudge, its name, its key where known, whether it is the warm pick, and its job.
    const jobs = batch.flatMap(({ state, save, recipe, trials }, s) => trials.flatMap((trial) => {
      if (!parts(s)) return [];
      if (!skill) return [...state.offered.filter(([i, target, name]) => matches(name, state, i, target) && (!took || took[s].includes(`${i}:${target}`))).map(([i, target, name]) => ({ s, trial, name, key: `${i}:${target}`, job: forkOf(state, save, recipe, trial, { key: `${i}:${target}` }) })),
        ...on === null ? [] : [{ s, trial, name: null, free: true, job: { ...forkOf(state, save, recipe, trial, {}), option: null } }]];
      const own = skill[s].names.map((name) => ({ s, trial, name, job: forkOf(state, save, recipe, trial, { name }) }));
      if (horizon !== null) return own.length || optionless(recipe, state.side) ? [{ s, trial, name: null, free: true, job: { ...forkOf(state, save, recipe, trial, {}), option: null, tally: state.side, blows: true } },
        { s, trial, name: null, without: true, job: { ...forkOf(state, save, save.recipe, trial, {}), option: null, fresh: true, cold: state.side, tally: state.side, blows: true } }] : [];
      const pick = state.pick && !ofKin(state.pick[2]) ? state.pick : null, key = pick && `${pick[0]}:${pick[1]}`;
      return [...own,
        ...pick ? [{ s, trial, name: pick[2], job: forkOf(state, save, recipe, trial, { name: pick[2] }) },
          { s, trial, name: pick[2], key, warm: true, job: forkOf(state, save, save.recipe, trial, { key }) }] : []];
    }));
    const rows = await pool.run(jobs.map(({ job }) => job));
    batch.forEach(({ state, trials }, s) => {
      const forks = jobs.flatMap((fork, k) => fork.s === s ? [{ fork, row: rows[k] }] : []);
      const astray = forks.filter(({ row }) => row.at !== state.at).length;
      if (astray) { failed++; console.log(`${state.key} ${state.side} at ${state.t.toFixed(3)} s: ${astray} of ${forks.length} forks did not start on the bank's poses`); }
      for (const { row } of forks) { if (row.chose) row.chose.taken ? taken++ : refused++; if (row.run && !row.run.to) cut++; }
      appendFileSync(out, JSON.stringify({ commit: at, game, key: state.key, side: state.side, t: state.t, time: state.time, from: state.from, file: state.file, pick: state.pick, ...settings,
        trials: [trials[0] ?? nudges, nudges], ...skill ? { offered: skill[s].offered } : {}, ...took ? { took: took[s], asked: asks[s].map((one) => one.asked) } : {},
        forks: forks.filter(({ fork }) => !fork.warm && !fork.free && !fork.without).map(({ fork, row }) => forkRow(fork, row, state.side)),
        ...horizon !== null || on !== null ? { free: forks.filter(({ fork }) => fork.free).map(({ fork, row }) => forkRow(fork, row, state.side)) } : {},
        ...horizon !== null ? { without: forks.filter(({ fork }) => fork.without).map(({ fork, row }) => forkRow(fork, row, state.side)) } : {},
        ...skill ? { warm: forks.filter(({ fork }) => fork.warm).map(({ fork, row }) => forkRow(fork, row, state.side)) } : {} }, round) + "\n");
      forked += forks.length; statesForked++; if ((horizon !== null || rival !== null) && forks.length) { read++; now.add(state.file); }
    });
    if (b === 0) {
      // The states still to look at: under `--horizon`, as many as it takes to fork those wanted, at the share of the first batch the skill was on offer at.
      const more = Math.min(todo.length - batch.length, horizon === null ? Infinity : (wanted - read) * batch.length / Math.max(1, read));
      const seconds = (performance.now() - from) / 1000, perFork = seconds * lanes / Math.max(1, jobs.length), perState = seconds * lanes / batch.length;
      const share = skill ? ` (the skill's ${(skill.reduce((a, one) => a + one.names.length, 0) / batch.length).toFixed(1)} Options a state, the state's own ${(batch.reduce((a, { state }) => a + state.offered.length, 0) / batch.length).toFixed(1)})` : "";
      console.log(`the price, from the first ${batch.length} states: ${(jobs.length / batch.length).toFixed(1)} forks a state${share}, ${perFork.toFixed(2)} worker-seconds a fork, ${perState.toFixed(0)} a state; `
        + `${Math.floor(8 * 3600 * lanes / perState)} states a night on ${lanes} workers; about ${(more * perState / lanes / 3600).toFixed(1)} h more for the other ${Math.round(more)}`);
    } else console.log(`${statesForked} of ${todo.length} states${horizon === null ? "" : `, ${read} of ${wanted} with the skill on offer`}, ${forked} forks, ${((performance.now() - began) / 60000).toFixed(1)} min`);
  }
  // What each Mind priced its Options at, at each state forked on this game that has no line of it yet (`offers.jsonl`).
  if (horizon !== null) {
    const offers = join(folder, "offers.jsonl"), priced = new Set();
    if (existsSync(offers)) for (const line of jsonLinesOf(offers)) if (gameOf(line, commit) === game && line.added === added) priced.add(line.file);
    const owed = states.filter((state) => (had.has(state.file) || now.has(state.file)) && !priced.has(state.file));
    for (let b = 0; b < owed.length; b += lanes) {
      const batch = owed.slice(b, b + lanes).map((state) => ({ state, save: deserialize(gunzipSync(readFileSync(join(folder, state.file)))) }));
      const rows = await pool.run(batch.flatMap(({ state, save }) => [offersOf(state, save, recipeOf(save, state), null), offersOf(state, save, save.recipe, state.side)]));
      batch.forEach(({ state }, s) => appendFileSync(offers, JSON.stringify({ commit: at, game, key: state.key, side: state.side, t: state.t, file: state.file, added, pick: state.pick,
        held: pricedOf(rows[2 * s]), without: pricedOf(rows[2 * s + 1]) }, round) + "\n"));
    }
    if (owed.length) console.log(`what each Mind had on offer and took at ${owed.length} states forked: ${offers}`);
  }
} finally { await pool.close(); }
console.log(`forked ${statesForked} states${horizon === null ? "" : `, ${read} with the skill on offer`}, ${forked} forks (${taken} taken, ${refused} refused, ${cut} cut at ${cap} s or the verdict) in ${((performance.now() - began) / 60000).toFixed(1)} min; ${failed} states astray`);
if (horizon !== null) {
  // Whether the skill added makes no Option of its side's Mind, read off a state its side decided: what its install prices of its own Option is none.
  const one = states.find((state) => deciderOf(state) === entrants[0]), save = one && deserialize(gunzipSync(readFileSync(join(folder, one.file))));
  console.log(JSON.stringify({ forked: { states: statesForked, read, total: had.size + read, exhausted: statesForked === todo.length, optionless: !!one && optionless(recipeOf(save, one), one.side) } }));
}
if (failed) process.exitCode = 1;

/** Numbers to four places, as the record's rows (`rowText`). */
function round(_, v) { return typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v; }

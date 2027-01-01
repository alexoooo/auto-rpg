/**
 * **The hub** (`npm run hub`): the ratings workflow and the skill workflow (`hub/skill.mjs`),
 * served at http://localhost:5190 (`AUTO_RPG_HUB_PORT` where it is set) as a page and as JSON.
 * Agents read it and report to it; it never calls them. Anyone may run one on their copy of the
 * project.
 *
 * Its record is the facts only (`src/app/hub/facts.ts`): each fighter tried and each reading of a
 * fighter's compute, and the skill workflow's facts, kept in a SQLite file Git does not see
 * (`hub/record.mjs`), one hub's alone. It commits none of it: what it commits is what a fact names
 * to be kept in Git (a look's files). What the Arena lists (`hub/frontier.json`) no rating changes. Ratings, their history and the frontier are worked out from it, once for the facts as
 * they stand. What is in flight (who holds the task, the fighter being played) is this
 * hub's alone and never written: started, the hub is idle, playing, writing and committing nothing
 * until asked; stopped, what was in flight is gone, to be proposed again, or for a skill task asked
 * again by `POST /resume { by }` (a probe asked and not ended, a search or a write under way).
 *
 * **The ratings workflow**, one task, `ratings`:
 * - `propose`: an agent takes it, follows its instruction (`INSTRUCTION`, the task's `input`: the
 *   steps an agent takes) and reports a fighter, `{ configuration }` (a body, physique,
 *   attributes, loadout, skills and a mind, a preset's id or the Mind's config itself, one the same
 *   as a preset's named by its id, `namedMind`; see `hub/play.mjs`).
 * - `play`: the hub reads the compute of every fighter rated on the era with none by `COMPUTE_METHOD` (`unread`), then
 *   plays it against the frontier of all fighters, the fighters worth beating (with none yet,
 *   every fighter played on the era): against every other frontier fighter while there are at most
 *   `PANEL_SIZE`, else against that many drawn with its id as the seed (`panelOf`), so a
 *   submission's bouts stay fixed as the frontier grows. Unless the game refuses it, it records what
 *   came of it. Back to `propose`; then it reads the fighter's compute. A fighter proposed again is
 *   a rematch against fighters it has not met (`freshPanel`, `hub/search.mjs`), a bout being fixed
 *   by its recipe: its bouts add to those it played before, its compute readings to its others. On
 *   the same game against the same opponents it is not played again.
 *
 * **The era** (`ERA`, `src/app/hub/ratings.ts`): ratings (`GET /ratings`), compute (`GET /compute`),
 * the frontier (`GET /frontier`, `GET /frontier/below`) and the panel a fighter
 * is drawn are fitted over the plays and readings since the game's cleanup landed; a fighter of before
 * stays in the record, named, its bouts played again by id (`GET /fighters`, `/bouts`, `/lapses`).
 *
 * **The frontier search** (`hub/search.mjs`): `POST /frontier/search { by, body, loadout, proposals,
 * seed, from }` has the hub propose fighters to this task itself, in series, each one change from a fighter
 * of the era's frontier of that body and loadout drawn by `seed` (0 where none is given), the first
 * the body as the game fields it, each a fighter of the frontier played once more against a fresh
 * panel before it is proposed from, until `proposals` are played; with `from`, a fighter's id, from
 * that one and what it finds from it. `GET /frontier/search` is what it
 * does (`playing`), what it tried and what each read (`tried`: its change, rating, compute, whether
 * it joined the frontier, or why the game refused it), and why it ended (`ended`);
 * `DELETE /frontier/search { by }` stops it after the fighter in play. A restart stops it; `POST
 * /resume` goes on with it.
 *
 * Its bouts run alone, so nothing of its own runs beside a reading of compute. Up to three skill
 * jobs run at once (`hub/schedule.mjs`): a probe beside its own task's measure, and one task's look
 * never waiting on another's fight reading; and one set of lapses beside them (`LAPSES`). Its rating bouts and looks take `defaultLanes` workers
 * (`AUTO_RPG_LANES` where the machine sets it), each played as a lane of the machine's comes free.
 *
 * **Each bout, to play again** (`GET /bouts/<fighter>`): every bout a fighter played, as the fighter
 * or as an opponent, from its side, each with the Arena link that plays it (`boutSearch`) on the
 * game at `AUTO_RPG_GAME` (`npm run dev`'s where it is not set).
 *
 * **A fighter's lapses** (`hub/lapses.mjs`: its falls with nothing touching, a foe lying and not
 * attacked): every bout the hub plays keeps them. `POST /lapses { by, fighter, opponents }` (a
 * fighter and those it meets, each a fighter of the record's id or a configuration: the Arena's
 * own Warrior is no fighter of the record) plays the fighter's bouts against each for them, the
 * bouts their recipes fix (at the league's gaps, or with `starts` at that many gaps spread over
 * them, from both sides: a reading that needs more bouts than the league's 22; with `tree`, a
 * worktree of the repository's standing unchanged on a commit of main's (`treeAsked`), played on
 * its code as a probe plays one; with `rules`, played by those of its rules, `BoutRules`), and records them
 * (`LapsesRead`, its bouts kept apart in the record): nothing of the ratings, and no fighter of
 * the record made. With `beside` (a fighter, of the record's id or a configuration), they are a set
 * read against three plays of it (`DITHERS`, `besidePlays`): those of its plays against the same
 * opponents at the same `starts` on the main tree's code as it stands that are not kept are played
 * first (the answer says how many bouts and about how long), then the set, unless it is the first
 * of them. `GET /lapses/<fighter>` is its newest bouts that keep them, by
 * opponent: read together (`lapsesRead`), and each bout with its own and the link that plays it,
 * a set read beside its three plays once they are kept, and where its code is not theirs, so said
 * (a play of the main tree's code is read with its own three, once they are kept);
 * `GET /lapses`, what is asked, the one playing with when it began (`playing`); `DELETE /lapses/<fighter>` withdraws its plays asked and
 * waiting, and stops the one playing (its bouts are kept only once all are played, so a play stopped
 * keeps none), the answer saying which. `GET /lapses/<fighter>/options` is what each of its
 * Options said against what came of it (`hub/said.mjs`), read with the newest state value, or with
 * `?data=<version>`'s: about a minute, and no bout played.
 * `GET /tasks/<id>/repeats?fighter=<id>&against=<id>&stage=<stage>` reads the latest saved
 * main-tree lapses for repeated damaging strikes while up against a foe lying (`hub/repeats.mjs`).
 * Pin a `commit`, select comma-separated `gaps`, or ask for a `minimum` count of openings with a
 * second hit, optionally `within` seconds of the first. A first hit timed at a win (`firstAtWin`)
 * shares its recorded time, to 0.01 s. This check leaves ratings and the task's finish alone.
 * **A fault sized** (`hub/sizes.mjs`): `POST /sizes
 * { fighters, rows, where, any, none, within }` reads, from each fighter's newest bouts that keep
 * their lapses played on the main tree's code and playing nothing, how often its rows of a kind the condition holds for come and
 * the falls with nothing touching that follow one against any other second. **A drill made of a fault** (`hub/moments.mjs`): `POST /moments
 * { by, fighter, opponents, starts, kinds }` plays the fighter's bouts as `/lapses` does and keeps,
 * under `.cache/hub/moments/<set>/`, a save of the bout a second before each of its own steps of
 * `kinds` (`KINDS`, `hub/drills.mjs`, all where none are named): a set of moments, recorded with the code that kept
 * them; `POST /drills { by, moments, fighter }` plays each moment of set `moments` on from its save
 * on the working tree as it stands, committed or not, with `fighter` (of the same body; the set's
 * own where none is given) in its fighter's place, a few seconds each, and records what it read
 * (`drillRead`, `hub/drills.mjs`); with `draws`, a null of the set, each moment played that many
 * times, the kept fighter nudged `nudge` m/s (`NUDGE` where none is given) as it loads, or with `at`
 * that many s before its kept step lifts, or "landing" as it lands, which each other drill is set
 * beside (`beside`): a change to what a skill does read in minutes on the states its
 * fault came from; with `tree`, on a worktree's code (`treeAsked`); with `trace` (`{ paths, every, seconds }`), each
 * moment's state tick by tick from its kept row, kept in a file its fact names. `GET /moments` is every set, each drill of it and how each moved from the first
 * (`drillsBeside`), each that could not be played with why, and what is being kept or drilled now; `GET /moments/<set>`, one. **A strip of a bout** (`POST /strips { by, left,
 * right, gap, about, from, to, every, scale }`, `hub/strip.mjs`; `left` and `right` fighters as
 * above; `scale` closer than a whole body for its feet) is
 * drawn about a moment for whoever is asked what it looks like: it answers at once with the
 * files it will write, under `.tmp/strips/`, there once drawn. `{ by, trial, along, from, to, every, scale }` draws a trial of a lone
 * body instead (`trial`: `{ evaluation, protocol, subject, condition }`, `hub/lone.mjs`; `along`, degrees from its forward, 0 unless given).
 *
 * **A network trained** (`POST /trainings { by, environment, seed, decisions, keep, starts, trainer }`, `hub/trainings.mjs`): on
 * main's commit, in a checkout of its own, in turns of about half an hour with the queue's other jobs between; each policy
 * kept is played with no noise on the same starts. `GET /trainings` and `GET /trainings/<id>` say how far it is and what each
 * policy read; `DELETE /trainings/<id> { by }` stops it; `POST /trainings { by, id, decisions }` goes on with it, and so does
 * `POST /resume` with one a hub's end cut short.
 *
 * **Strike opportunities** (`POST /opportunities { by, entrants, variation, limb, compare, count, split, bank }`).
 * Absent a bank, keep six starts each way. Pass the bank commit printed in the log to reuse those starts.
 * Compare the named variation's readiness on the same swings. GET /opportunities reports the running job.
 *
 * **Data bouts** (`POST /explore { by, body, loadout, share, hours }`): each fighter of the
 * frontier of that body and loadout played against its panel as a rated play is (`opponentsOf`),
 * its decisions and its opponents' explored at `share` (0.1 unless given; `hub/play.mjs`), into the
 * fight record alone: the Options a rated bout never takes, with the chance each was taken, for
 * the fits. Its games are no fighter's: nothing of it is rated. GET /explore is the run playing.
 *
 * **The Mind's prices measured again** (`POST /measures { by, entrants, fits, write, again,
 * alone, hours }`, `research/minds/measure.mjs`): one matchup's bouts played into the fight record
 * (`entrants`, one for its mirror, each the tournament's `mind/body/left,right` with any
 * `+skill/variation`), then the fits named (`FITS`; all of them unless named) on every matchup
 * the record keeps of their Minds (with `alone`, on this matchup's newest play and a bank's forks
 * only where it was made on that play's game), written where the game reads them only with `write`.
 * With `forks` (true, or how many states), the matchup is banked first (`bank.mjs`: its bouts played
 * into the record, every tenth decision saved) and forked (`fork-bank.mjs`: each save's own pick held
 * to its end under four nudges, that many states of them where a number; the bouts' first decisions
 * forked whole), the forks the walks' fit reads held to their end. With `only`
 * (`"low-kick"`), the forks alone, of the Options whose names begin so, wherever on offer and
 * whatever the Mind took: what a skill brings where the Mind would not have it to its end. With `on`
 * (s, `forks` a number), every Option on offer at that many states where the first entrant's Mind
 * began one, each fork played on to that one clock beside the Mind left free, under `nudges` nudges;
 * with `rival`, a fighter, by its id or as its configuration, whose Mind chooses among the same
 * Options otherwise, only the two Options the two Minds take, at the states where they take
 * different ones (`fork-bank.mjs`'s `--rival`); its entrants may be fighters' ids. With
 * `bouts`, its bank is that many of the matchup's bouts from each side, not all. It is
 * the hub's one job at a time like any other, ended past `hours` (`BUDGET_HOURS` unless given)
 * and picked up where it stopped when asked again; it answers at once with its log, under
 * `.tmp/measures/`. `GET /measures`, the one running now, or none. What a Mind reads of a body
 * it has no bouts of comes from the nearest body's, so a body is measured before its fights are
 * tuned on it. To measure an installed balance on another body, send
 * `{ by, body, balance, fits, write: true }` with its variation and the names of its install
 * measurements. Each updates that body's rows with what the fighters worked on hold (`itemsOf`) and keeps the trials beside the log.
 *
 * **The step's time before and after a change** (`POST /step-times { by, before, after, args,
 * hours }`, `hub/step-times.mjs`): `research/step-time.mjs` played on the code before, the code
 * after and the code before again, so the reading after is set against the band between the two
 * before. `before` and `after` each name a checkout: `.` the main one, or a worktree's path. It
 * refuses while a file is changed and not committed in either, and a worktree on no commit of main's. It is the hub's one job at a time
 * and answers at once with its log, under `.tmp/step-times/`. `{ by, what: "muster" }` times a crowded level instead, on one checkout,
 * and `{ by, what: "offline" }` says where the time of the hub's own fights and drills goes. `GET /step-times`, the one running now, or none.
 *
 * **Whether the Robbed Crypt's runs come to an end** (`POST /tasks/robbed { by, seeds, layouts, hp, dead, tree }`, `hub/robbed.mjs`): each seed
 * played in each layout, how it ended, what he saw and the longest time nothing happened, in a log under `.tmp/robbed/`.
 *
 * **A strike's throws read one by one** (`POST /throws { by, body, loadout, skill, foe, throws, seed, settings }`, `hub/throws.mjs`): each of
 * `settings` (`{ name, variation, tuning }`) thrown from the same starts, half standing and half walking, at a Warrior or, `foe` "none", in
 * the air: how far he turns, how high the hand winds, how the edge goes and what it met, each against the first, in a log under
 * `.tmp/throws/` with a strip of each. It refuses while a file is changed and not committed. `GET /throws`, the one running now, or none.
 *
 * **Kept rows played again on a change** (`POST /replays { by, tree, evaluation, protocol,
 * subjects, minutes }`, `hub/replays.mjs`): the evaluation's cases played in `tree`, a worktree
 * standing on the change's commit, one of main's, that keeps its own rows, each row then set against the one the main
 * checkout keeps of its key. Its log, under `.tmp/replays/`, names each row that moved and what
 * of it moved: its reading, how long it played, its fault or its digest. It refuses the main
 * checkout, and a worktree with a file changed and not committed or on no commit of main's. `GET /replays`, the one
 * running now, or none.
 *
 * **What the hub runs now** (`GET /running`, the queue's jobs begun: each its task, `lapses` for a set of
 * them, `drills` for moments kept or drilled and strips, or null for the ratings' bouts and compute readings): a job plays the working tree, so an edit to
 * a file it loads, committed or not, has it play two codes: lapses, moments, looks and rated plays so
 * played are thrown away. `GET /measures` and `GET /lapses` alone each miss the others. **What waits**
 * (`GET /waiting`): the jobs asked and not begun, in the order asked, a logged run's by its route
 * (`what`: `measures`). A job of no lane holds back every one after it.
 *
 * **A study** (`POST /tasks { workflow: "study" }`, then `propose`, `withdraw`, `play` and `close` of `/tasks/<id>`): many
 * ideas tried towards one goal, by the types of `hub/model.ts` (`hub/studies.ts`).
 *
 * **What the page reads** is little and asked for as it is opened: `GET /tasks` lists each task
 * where it stands with its last few facts, `GET /tasks/<id>/history` is one with every fact, summed
 * over its trials (`GET /tasks/<id>?full` has each apart), and `GET /ratings/latest` each fighter's
 * rating now, by its id.
 *
 * **This hub's name and when its record last grew** (`GET /hub`, `{ name, last }`): its machine's,
 * as each skill task it opens names it (`HUB`), so its page tells its own tasks from those another
 * machine's hub opened.
 *
 * **Compute in ms on this machine** (`GET /compute`): a fighter's compute, a multiple of the no-op
 * mind's, times what the no-op costs here on its body (`baselines`): read when first asked for
 * (null until then), the no-op's bouts of a reading on each body played, on one core, a few seconds
 * each, and again with each reading. A fighter rated is read once by itself; `POST /compute { by,
 * fighters }` reads those named again, by their ids, one after another with nothing of the hub's beside them.
 */
import { createServer } from "node:http";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, extname, join, relative, resolve } from "node:path";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import "../tests/harness/preload-data.mjs";
import { BOUT_RULES } from "../src/combat/rulebook.ts";
import { asRecorded, boutRefusal, boutSearch, COMPUTE_METHOD, entrantOf, lacksFile, mindOf, namedMind, sealedRefusal, tuningRefusal, variationsOf } from "../src/app/hub/facts.ts";
import * as ratings from "../src/app/hub/ratings.ts";
import { partValuesOf } from "../src/app/hub/parts.ts";
import { STRIKE_OUTCOMES } from "../src/minds/option/predictions/strike-outcome.ts";
import { VERSION_DATA } from "../src/minds/catalog/data-versions.ts";
import { rowStore } from "../scripts/evaluation-rows.mjs";
import { defaultLanes } from "../scripts/lanes.mjs";
import { gameCommit, hubTraces, matchupsWhere, pruneRecord } from "../research/minds/record.mjs";
import { READING as PREDICTORS } from "./predictors.mjs";
import { staleFits } from "./stale.mjs";
import { refusedHereAlone, unread, VERSIONS, versionOf } from "./versions.mjs";
import { loadPackages } from "../src/app/package/named.ts";
import { fighterId } from "./fighter.mjs";
import { FIGHT_BOUTS } from "./fights.mjs";
import { repository } from "./code.mjs";
import { besideParted, decidedRead, drillRead, drillsBeside, KINDS, NUDGE, replays } from "./drills.mjs";
import { besidePlays, DITHERS, lapsesRead, worseBeside } from "./lapses.mjs";
import { repeatsOf } from "./repeats.mjs";
import { gapsOf } from "./bout.mjs";
import { loneTrial } from "./lone.mjs";
import { rowNames, sized, sizeFaults } from "./sizes.mjs";
import { COPY_EVERY, openRecord, RECORD } from "./record.mjs";
import { LoggedRuns } from "./logged-runs.mjs";
import { mixFault, readBeside, worseMixed } from "./mixed.mjs";
import { KEPT, kindIn } from "./crypt-moments.mjs";
import { LOADS, mixes } from "./crypt-play.mjs";
import { cryptRead, DRIVER, startsIn } from "./crypt-starts.mjs";
import { cryptContest, fallenContest } from "./crypt-contest.mjs";
import { studies } from "./studies.ts";
import { argumentOf } from "../research/minds/entrants.mjs";
import { HUB, skillWorkflow } from "./skill.mjs";
import { BUDGET_HOURS, INSTALL, orderRefusal } from "./recipe.mjs";
import { defaultMind, partLookup } from "../src/app/catalog.ts";
import { optionsOf } from "../src/minds/option/assembly/config.ts";
import { EMPTY_LOADOUT } from "../src/core/bodies/items/carried.ts";
import { REFERENCE_BATTLE } from "../src/game/dungeon/reference.ts";
import { COMMANDERS } from "../src/app/registration/commanders.ts";
import { commanderFaults } from "../src/minds/command/commander.ts";
import { characterNamed, HUMANOID_MODELS, modelCharacter } from "../src/core/bodies/models.ts";
import { BALANCE_VARIATIONS } from "../src/skills/locomotion/balance/index.ts";
import { askReplay } from "./replays.mjs";
import { errorLine, ran } from "./runs.mjs";
import { askRobbed, ROBBED_STEPS } from "./robbed.mjs";
import { askStepTimes } from "./step-times.mjs";
import { askThrows } from "./throws.mjs";
import { Trainings } from "./trainings.mjs";
import { fixWorkflow, standing } from "./fix.mjs";
import { scheduler } from "./schedule.mjs";
import { freshPanel, frontierSearch, SEARCH_FILE } from "./search.mjs";
import { drawable, inFocus, outside } from "./focus.mjs";

const PORT = Number(process.env.AUTO_RPG_HUB_PORT ?? 5190);
if (!Number.isInteger(PORT) || PORT <= 0) throw new Error(`AUTO_RPG_HUB_PORT is a port, not ${process.env.AUTO_RPG_HUB_PORT}`);
const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** The game a bout's link opens. */
const GAME = process.env.AUTO_RPG_GAME ?? "http://localhost:5180/";
/**
 * Whether a rating's bouts (`tryFighter`), and the main tree's read for their lapses (`readLapses`),
 * record their decisions into the fight record (`hub/play.mjs`'s `trace`), each body and loadout's
 * rows then pruned to their budget (`pruneTraced`): unless `AUTO_RPG_HUB_TRACE=0` (`hubTraces`).
 */
const TRACE = hubTraces(process.env.AUTO_RPG_HUB_TRACE);
const PAGE = new URL("./page.html", import.meta.url), LOOKS = resolve(ROOT, "research/looks");

defaultLanes(); // a wrong AUTO_RPG_LANES stops the hub here, before it serves anything
/** The record (`hub/record.mjs`): its facts, the same frozen array until one is appended, and a fact's bouts, kept apart. */
const store = openRecord(resolve(ROOT, RECORD)), { facts, boutsOf: keptBouts } = store;

/** Copy the record beside itself (`copy`): as the hub starts, then every `COPY_EVERY`. */
const copyRecord = () => store.copy().then((to) => console.log(`the record copied to ${relative(ROOT, to)}`), (error) => console.error(`the record was not copied: ${error.message}`));
copyRecord();
setInterval(copyRecord, COPY_EVERY).unref();

/** Append a fact to the record. */
const record = (fact) => store.record(fact);

/** Say what the hub did, `message`, and commit `paths` (a look's verdict and counts) with it, those files alone, where it names any. */
function commit(message, paths = []) {
  console.log(`hub: ${message.split("\n")[0]}`);
  if (!paths.length) return;
  try {
    execFileSync("git", ["add", "-f", ...paths], { cwd: ROOT });
    // A look measured again whose files say what they said changes nothing: nothing to commit, and nothing failed.
    if (spawnSync("git", ["diff", "--cached", "--quiet", "--", ...paths], { cwd: ROOT }).status === 0) return;
    execFileSync("git", ["commit", "-q", "-m", `hub: ${message}`, "--only", "--", ...paths], { cwd: ROOT });
  } catch (error) { console.error(`${paths.join(", ")} written but not committed: ${error.message}`); }
}

/** `read` of the facts, worked out once for the facts as they stand (`facts()` is the same array until one is appended). */
const once = (read) => {
  let of = null, value;
  return (all, ...rest) => rest.length ? read(all, ...rest) : all === of ? value : (value = read(of = all));
};
const pool = once(ratings.pool), computeOf = once(ratings.computeOf), computeIntervals = once(ratings.computeIntervalsOf), ratingsOf = once(ratings.ratingsOf), frontierOf = once(ratings.frontierOf), ofEra = once(ratings.ofEra);
const ratingHistory = once(ratings.ratingHistory), belowFrontier = once(ratings.belowFrontier), ratingIntervals = once(ratings.ratingIntervalsOf), partValues = once(partValuesOf);
const { groundsOf, guessedRating, PANEL_SIZE, panelOf } = ratings;

const head = () => execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
const now = () => new Date().toISOString();


/** What whoever takes the ratings task is asked to do. */
const INSTRUCTION = [
  "The aim: a fighter on the frontier, one no other is both stronger and cheaper than (the page; GET /frontier, GET /ratings, GET /compute).",
  "1. GET /tasks/ratings. Go on only where its step is \"propose\" and its holder null; at \"play\" the hub is playing a fighter.",
  "2. POST /tasks/ratings/take { \"by\": <your name> }.",
  "3. Pick a fighter: { \"body\", \"physique\": {}, \"attributes\": {}, \"loadout\": [left, right], \"skills\": [\"skill/variation\", ...], \"mind\": <a preset's id, or the Mind's config as the game's Mind editor builds it> }. "
    + "A Mind's config the same as a preset's is that preset's fighter. A new skill variation or kind of Mind enters the way the ones there do, pickable in the game, committed on main before it is proposed. "
    + "The hub proposes fighters itself too, one change at a time from the frontier (POST /frontier/search; GET /frontier/search says what it tried), taking this task for each as an agent does and waiting while an agent holds it. "
    + "A fighter proposed again is a rematch against fighters it has not met, its bouts added to its others; a bout is fixed by its recipe, so the same opponents again would say nothing more.",
  "4. POST /tasks/ratings/result { \"by\", \"commit\": <git rev-parse HEAD>, \"data\": { \"configuration\": <the fighter>, \"opponents\": <optional ids> } }. "
    + "The hub checks it with the game, plays it against the frontier (or the pool's fighters `opponents` names: two fighters read on the same opponents, say), records what came of it and reads its compute.",
  "5. Read how it did from the hub, its numbers as it gives them, never from memory: this task's results, GET /ratings, GET /compute, GET /frontier.",
].join("\n");

/** The one task, in flight here alone; its results are the record's fighters tried. */
const task = { id: "ratings", workflow: "ratings", step: "propose", holder: null, proposal: null, input: { instruction: INSTRUCTION } };
const results = () => facts().filter((e) => e.type === "tried")
  .map(({ by, at, commit, fighter, configuration, games, refused }) => ({ by, at, commit, data: { fighter, configuration, ...games ? { games } : {}, ...refused ? { refused } : {} } }));
const shown = () => ({ ...task, results: results() });

/** What a skill task's fact holds of each trial apart, by its key: read by the hub from the record, drawn on no page, and most of a task's bytes. */
const BY_TRIAL = new Set(["feet", "footing", "files", "bySet", "short"]);
/** `facts` without what they hold of each trial apart (`BY_TRIAL`). */
const summed = (facts) => JSON.parse(JSON.stringify(facts, (key, value) => BY_TRIAL.has(key) ? undefined : value));
/** A skill task as `GET /tasks` lists it: where it stands and its last few facts, its instruction only while it is open. */
const listed = ({ baseline: _, foretold: __, facts: all, input: { instruction, ...input }, ...one }) =>
  ({ ...one, input: one.step === "closed" ? input : { ...input, instruction }, facts: summed(all.slice(-5)) });
/** When the record last grew: its last fact's time. */
const lastAt = () => facts().at(-1)?.at ?? null;
/** What each fighter the hub tried is in words, by its id. */
const fighterNames = once((all) => Object.fromEntries(all.filter((e) => e.type === "tried").map((e) => [e.fighter, ratings.describe(e.configuration)])));

/**
 * The fighter `configuration`'s bouts against `opponents` (`hub/play.mjs`), at the league's gaps or at `starts` of them spread over those, each
 * moved by `dither` m, their decisions recorded where `trace` is given, `kept` an earlier play of them to check and keep, their rules the Arena's but for
 * `rules` where given: its answer, or `{ failed }`.
 */
const bouts = (configuration, opponents, starts = null, tree = ROOT, dither = 0, signal = undefined, trace = null, kept = null, rules = undefined) =>
  ranScript("hub/play.mjs", { fighter: configuration, opponents, ...(starts ? { starts } : {}), ...(dither ? { dither } : {}), ...(trace ? { trace } : {}), ...(kept ? { kept } : {}), ...(rules ? { rules } : {}) }, tree, signal);
/** The code `hub/play.mjs` plays a fighter's bouts on (`POST /lapses`). */
const played = repository(ROOT, ["hub/play.mjs"]);

/**
 * `run`'s answer, played on the working tree as `code` (a `repository`) reads it, with its key as
 * it began; `{ moved }` where the tree's code moved while it ran: a script's workers start as the
 * machine's lanes come free, so those started after an edit play the edited code, and what it
 * played is no one code's.
 */
async function onOneCode(code, run) {
  const key = code.worktreeKey(), answer = await run();
  return code.worktreeKey() === key ? { key, answer } : { key, moved: true };
}

/**
 * `bouts` of a fighter rated, or its compute, on one code (`onOneCode`): `{ failed, moved }` where the
 * tree's code moved while they were played, so nothing of them is recorded as one code's.
 */
async function ratedBouts(...asked) {
  const { answer, moved } = await onOneCode(played, () => bouts(...asked));
  return moved ? { failed: "the working tree's code changed while they were played", moved } : answer;
}

/**
 * The worktree a call's `tree` names (`named`; none, null), a path from the main checkout, or why
 * it is refused: no worktree of this repository's, or one the hub does not play (`treeRefusal`).
 */
function treeAsked(named, traced = false) {
  if (named === undefined) return { tree: null, refused: null };
  const trees = played.worktrees(), tree = trees.find((one) => one === resolve(ROOT, String(named))) ?? null;
  if (!tree) return { tree, refused: `tree: a worktree of this repository's (${trees.map((one) => relative(ROOT, one).replaceAll("\\", "/")).join(", ") || "none"})` };
  return { tree, refused: played.treeRefusal(tree, traced) };
}

/** Script `script` of the hub's run with `input` (JSON on its stdin): the last line it printed, read, or `{ failed }` with its error. */
async function ranScript(script, input, cwd = ROOT, signal = undefined) {
  // Its error kept with its failure: strides' trial failed "exit 1", its cause only in the hub's own output. Stopped by `signal`, it is killed.
  const child = spawn(process.execPath, [script], { cwd, stdio: ["pipe", "pipe", "pipe"], ...(signal ? { signal } : {}) });
  child.on("error", (error) => { err += `${error.message}\n`; });
  child.stdin.end(JSON.stringify(input));
  let out = "", err = "";
  child.stderr.on("data", (chunk) => { err += chunk; process.stderr.write(chunk); });
  for await (const chunk of child.stdout) out += chunk;
  const code = await new Promise((done) => child.on("close", done));
  return code === 0 ? JSON.parse(out.trim().split("\n").at(-1)) : { failed: errorLine({ err, exit: code }) };
}

/** The body a no-op baseline is read on: a fighter's but its mind and skills. */
const bodyKey = (c) => JSON.stringify([c.body, c.physique, c.attributes, c.loadout, c.front]);
/** What the no-op mind costs on this machine on each body (`bodyKey`), ms a second of a bout, each side's share. */
const baselines = new Map();

/** Whether the no-op's costs are being read, or wait their turn (`measureBaselines`). */
let baselining = false;
/**
 * Read the no-op's cost here on every body played whose cost is not read yet: asked for by the
 * first reading of the fighters' compute in milliseconds (`GET /compute`), not by the hub
 * starting, where it held everything else on the queue for a minute each start.
 */
async function measureBaselines() {
  try {
    for (const configuration of pool(ofEra(facts())).fighters.values()) if (!baselines.has(bodyKey(configuration))) {
      const answer = await bouts({ ...configuration, mind: "noop" }, []);
      if (answer.noop !== undefined) baselines.set(bodyKey(configuration), answer.noop);
    }
  } finally { baselining = false; }
}

/**
 * The fighters a fighter of `configuration` is played against: the era's frontier's panel (`panelOf`), those rated nearest
 * its guessed strength (`guessedRating`) beside the opponents that ground the scale, or with no frontier every other fighter played on the
 * era; each with its configuration.
 */
function opponentsOf(configuration) {
  const id = fighterId(configuration), { fighters } = pool(facts()), front = frontierOf(facts(), () => "").filter((e) => drawable(e.configuration));
  const panel = front.length ? panelOf(front, id, PANEL_SIZE, 0, guessedRating(facts(), id, configuration), groundsOf(facts())) : [...pool(ofEra(facts())).fighters].filter(([f, c]) => f !== id && drawable(c)).map(([f]) => f);
  return panel.map((o) => ({ id: o, configuration: fighters.get(o) }));
}

/**
 * Play `proposal`'s fighter against the frontier, or against the fighters it names (`opponents`,
 * their ids), and record what came of it: its id, its games and its bouts, or why it has none. A bout
 * is fixed by its recipe (`boutSearch`: seed 0, the gaps `hub/play.mjs` plays), so a fighter
 * already played on the same game (`gameCommit`) against the same opponents is not played again:
 * its games and bouts are those recorded (`same`), and nothing is recorded.
 */
async function tryFighter({ configuration, by, commit: proposedAt, opponents: named }) {
  await measureAll(ratings.unread(facts()));
  const { fighters } = pool(facts()), id = fighterId(configuration), game = gameCommit(proposedAt || "HEAD");
  const opponents = named ? named.map((o) => ({ id: o, configuration: fighters.get(o) })) : opponentsOf(configuration);
  const key = (ids) => [...ids].sort().join(",");
  const same = facts().findLast((e) => e.type === "tried" && e.fighter === id && e.games && e.commit && gameCommit(e.commit) === game
    && key([...Object.keys(e.games), ...Object.keys(e.skipped ?? {})]) === key(opponents.map((o) => o.id)) && keptBouts(e));
  if (same) return { fighter: id, games: same.games, bouts: keptBouts(same), same: true };
  // With no opponent the first valid proposal has its compute alone. It must enter the
  // pool for the second proposal to have anyone to play.
  const traced = TRACE && opponents.length > 0, playedNow = await ratedBouts(configuration, opponents, null, ROOT, 0, undefined, traced ? { fighter: id } : null);
  if (traced) await pruneTraced();
  const answer = playedNow.compute === undefined ? playedNow : { ...playedNow, games: {}, bouts: [] };
  const tried = { type: "tried", at: now(), by, commit: proposedAt, fighter: id, configuration };
  if (answer.games) {
    const skipped = Object.keys(answer.skipped ?? {});
    record({ ...tried, games: answer.games, bouts: answer.bouts, ...skipped.length ? { skipped: answer.skipped } : {} });
    const rating = ratingsOf(facts()).get(id);
    commit(`${id} played ${opponents.length - skipped.length} fighters, ${rating === undefined ? opponents.length ? "not rated, holding a skill being developed" : "not rated: no fighter of the era to play yet" : `rated ${rating}`}${skipped.length ? `; ${skipped.join(", ")} not played, refused on this code` : ""}`);
    if (answer.compute !== undefined) recordCompute(id, configuration, answer);
  } else if (answer.refused) {
    record({ ...tried, refused: answer.refused });
    commit(`${id} refused`);
  } else console.error(`${id}'s bouts failed (${answer.failed}); nothing recorded`);
  return { fighter: id, ...answer };
}

/**
 * Play the fighter proposed, record what came of it, go back to `propose`, then read its compute:
 * what came of it (`tryFighter`). One rated already plays, unless it names its opponents, fighters it
 * has not met (`freshPanel`): its first panel again is the same bouts, which say nothing more of it.
 */
async function play() {
  const { configuration, opponents } = task.proposal, id = fighterId(configuration);
  const fresh = opponents || !ratingsOf(facts()).has(id) ? [] : freshPanel(facts(), id, 0, drawable);
  const tried = await tryFighter(fresh.length ? { ...task.proposal, opponents: fresh } : task.proposal);
  Object.assign(task, { step: "propose", holder: null, proposal: null });
  if (tried.games && !tried.same && tried.compute === undefined) await measure(tried.fighter, configuration);
  return tried;
}

/** How often the frontier search looks again at a ratings task an agent holds, ms. */
const SEARCH_WAIT = 5000;

/**
 * **A fighter the frontier search proposes** (`hub/search.mjs`), through the ratings task as an
 * agent's is: taken once it is at `propose` and no one holds it, played in the hub's turn (alone,
 * `run`), against `opponents` (ids) where named, else the frontier's panel; what came of it once its
 * compute is read. Played again where the code moved under it (`ratedBouts`): a failed play ends the search.
 */
async function searchPlays(configuration, opponents, by) {
  while (task.step !== "propose" || task.holder) await new Promise((done) => setTimeout(done, SEARCH_WAIT));
  Object.assign(task, { step: "play", holder: { by: "hub", since: now() }, proposal: { configuration, by, commit: head(), ...(opponents ? { opponents } : {}) } });
  const tried = await new Promise((done, failed) => run(() => play().then(done, failed)));
  return tried.moved ? searchPlays(configuration, opponents, by) : tried;
}

/** The frontier search (`POST /frontier/search`), its state kept across the hub's restarts. */
const search = frontierSearch({ file: resolve(ROOT, SEARCH_FILE), facts, plays: searchPlays, now });

/** Every fighter the hub played, by id, those only paired with others (`/lapses`) too, which no rating holds. */
const everPlayed = () => new Map([...facts().flatMap((fact) => fact.type === "lapses" ? Object.entries(fact.configurations) : []), ...pool(facts()).fighters]);

/** How the fighter of `configuration` sets each strike it holds and aims it, as one word: two of the same throw the same strikes at the same parts. */
const strikesAsSet = ({ mind }) => JSON.stringify((mind.options ?? []).filter(({ kind }) => kind.startsWith("strike-")).map(({ skill, aim, regions }) => [skill, aim, regions]));

/** The group of the fight record a pairing of the fighters `ids` is pruned and read in: its bodies and loadouts (`fighters`, by id); none for a fighter not known. */
function recordGroup(fighters, ids) {
  const configurations = ids.map((id) => fighters.get(id));
  return configurations.every(Boolean) ? [...new Set(configurations.map((c) => JSON.stringify([c.body, c.loadout])))].sort().join(" v ") : null;
}

/**
 * Prune the rows the hub's ratings recorded (`pruneRecord`): each body and loadout's to the record's
 * budget for one and the whole to its own, the matchups of a fighter no longer playable on this code (a deleted skill or Mind)
 * first, then the oldest. One on a data version this hub alone refuses (`refusedHereAlone`), or whose AI's file this machine has not got (`lacksFile`), is playable. A matchup of two bodies or loadouts is a group of its own.
 */
async function pruneTraced() {
  const { fighters } = pool(facts()), groupOf = (ids) => recordGroup(fighters, ids);
  const unplayable = (c) => boutRefusal(c) !== null && !refusedHereAlone(mindOf(c)?.data, VERSION_DATA) && !lacksFile(c);
  const refused = new Map(), refusedNow = (id) => refused.get(id) ?? refused.set(id, unplayable(fighters.get(id))).get(id);
  const deleted = await pruneRecord({ protocol: "hub", groupOf, doomed: (ids) => ids.some(refusedNow) });
  if (deleted.length) console.log(`the record's rows of ${deleted.length} pairings deleted past their budget: ${deleted.join(", ")}`);
}

/** A fighter played as a proposal is, or against the fighters named (`opponents`), its compute read after (a skill's finish, `hub/finish.mjs`): its id, games and bouts, or why it has none. */
async function fight(proposal) {
  const tried = await tryFighter(proposal);
  if (tried.games && !tried.same && tried.compute === undefined) await measure(tried.fighter, proposal.configuration);
  // The league always keeps its own gaps. A larger finish has its own
  // complete grid, kept in the run log and never added to those ratings.
  if (proposal.starts && tried.games && Object.keys(tried.games).length) {
    const { fighters } = pool(facts());
    const opponents = Object.keys(tried.games).map(id => ({ id, configuration: fighters.get(id) }));
    return { fighter: tried.fighter, ...await ratedBouts(proposal.configuration, opponents, proposal.starts) };
  }
  return tried;
}

/** Read the compute of each of `fighters`, an id with its configuration, one at a time. */
async function measureAll(fighters) {
  for (const [id, configuration] of fighters) await measure(id, configuration);
}

/** Read fighter `id`'s compute once more, over bouts of its own (`computeDither`). */
async function measure(id, configuration) {
  const dither = ratings.computeDither(facts(), id), answer = await ratedBouts(configuration, [], null, ROOT, dither);
  if (answer.compute === undefined) return console.error(`${id}'s compute was not read: ${answer.failed ?? answer.refused}`);
  recordCompute(id, configuration, answer, dither);
}

function recordCompute(id, configuration, answer, dither = 0) {
  baselines.set(bodyKey(configuration), answer.noop);
  record({ type: "compute", at: now(), fighter: id, compute: answer.compute, turns: answer.turns, ...dither ? { dither } : {}, noop: answer.noop, method: COMPUTE_METHOD });
  commit(`${id}'s compute: ${answer.compute.toFixed(2)}× the no-op mind (${answer.turns.map((turn) => turn.toFixed(2)).join(", ")})`);
}

/** Every bout `id` played, as the fighter or as an opponent, from its side, newest first, each with the Arena link that plays it again. */
function boutsOf(id) {
  const { fighters } = pool(facts()), turned = { won: "lost", drawn: "drawn", lost: "won" };
  return facts().filter((e) => e.type === "tried" && (e.fighter === id || e.games?.[id])).reverse().flatMap((e) => (keptBouts(e) ?? [])
    .filter((b) => e.fighter === id || b.opponent === id)
    .map((b) => {
      const mine = e.fighter === id, opponent = mine ? b.opponent : e.fighter, left = mine === b.left;
      const [l, r] = b.left ? [e.configuration, fighters.get(b.opponent)] : [fighters.get(b.opponent), e.configuration];
      return { at: e.at, opponent, gap: b.gap, left, outcome: mine ? b.outcome : turned[b.outcome], ending: b.ending, time: b.time, arena: new URL(boutSearch(l, r, b.gap), GAME).href };
    }));
}

/** The fields of a configuration `c` that are missing or of the wrong kind. */
const CONFIGURATION = { body: ["string"], physique: ["object"], attributes: ["object"], loadout: ["object"], skills: ["object"], mind: ["string", "object"] };
const configurationFaults = (c) => Object.entries(CONFIGURATION).filter(([k, types]) => !types.includes(typeof c[k]) || c[k] === null).map(([k]) => k);
/** A fighter asked for by its id among `fighters` or given whole as its configuration: its configuration, null where it is neither. */
const configurationIn = (fighters, one) => typeof one === "string" && fighters.has(one) ? fighters.get(one)
  : one && typeof one === "object" && configurationFaults(one).length === 0 ? asRecorded(one) : null;

/** Why one of `configurations` that plays an AI from a file does not play here, its file missing or its body unfit; null where each does. */
const fileRefusal = (configurations) => configurations.map((c) => sealedRefusal(c) && boutRefusal(c)).find(Boolean) ?? null;
/** Why what reads or sets a Mind's parts does not take one of `configurations` (`sealedRefusal`), or null. */
const sealed = (configurations) => configurations.map((c) => c && sealedRefusal(c)).find(Boolean) ?? null;

/**
 * The hub's bouts and looks in their turn (`scheduler`): three skill jobs at once, a ratings job
 * alone. What goes wrong is logged, so the server stays up.
 */
const run = scheduler(3, { held: () => standing(facts()) !== null });

/** The lapses' lane and pool: one set at a time, beside the skill jobs, since no set reads compute. */
const LAPSES = "lapses";

/**
 * Run `job` in the lane of moments kept, drills of them and strips: one at a time, among the probes, since it is
 * minutes and reads no compute. Run alone, a trace of a few falls waited behind three sets of lapses and two measures.
 */
const drill = (job) => run(job, "drills", "probes", "drills");

/** The lapses being read now (`POST /lapses`), or asked for and waiting their turn: who asked, of which fighter against whom, since when. */
const reading = [];
/** How each of `reading` is withdrawn while it waits, and stopped once it plays (`DELETE /lapses/<fighter>`). */
const stoppers = new Map();

/** Where the moments the hub keeps are (`POST /moments`), a folder a set; and the code a drill of them plays (`worktreeKey`). */
const MOMENTS = ".cache/hub/moments", CRYPT_MOMENTS = ".cache/hub/crypt-moments", drilled = repository(ROOT, ["hub/moments.mjs"]);
/** The moments being kept or drilled now, or asked for and waiting their turn: who asked, what, since when. */
const drilling = [];

/** Keep the moments `asked` for (`hub/moments.mjs`; `fighter` and each of `opponents` a configuration by its id), and record them. */
async function keepMoments(asked, configurations) {
  const { by, fighter, opponents, starts, kinds, set } = asked;
  try {
    const into = resolve(ROOT, MOMENTS, set);
    const { key, answer, moved } = await onOneCode(drilled, () => ranScript("hub/moments.mjs", { keep: { fighter: configurations[fighter], opponents: opponents.map((id) => ({ id, configuration: configurations[id] })), starts, kinds, into } }));
    if (moved) { rmSync(into, { recursive: true, force: true }); return console.error(`${fighter}'s moments were not kept: the working tree's code changed while they were`); }
    if (!answer.moments) return console.error(`${fighter}'s moments were not kept: ${answer.failed}`);
    record({ type: "moments", at: now(), by, commit: head(), code: key, fighter, configurations, opponents, starts, kinds, set, played: answer.bouts, moments: answer.moments });
  } finally { drilling.splice(drilling.indexOf(asked), 1); }
}

/** Record what the crypt set in log `set` came to (`CryptRead`), as `by` asked it, for the fix its log names if one: its log's reading, once, and the `seconds` it took where known. False where the log holds none. */
async function recordCrypt(set, by, seconds = null) {
  if (facts().some((e) => e.type === "crypt" && e.set === set)) return true;
  const { asked, kept, read } = await cryptRead(join(ROOT, ".tmp/rootbound", `${set}.log`));
  if (!read) return false;
  const { commit, code: _, fix, ...played } = asked;
  record({ type: "crypt", at: now(), by, commit, set, ...(fix ? { fix, worse: worseMixed(read) } : {}), asked: played, read, ...(seconds && !kept ? { seconds } : {}) });
  return true;
}

/** Set `set`'s moments (its `moments` fact), or null. */
const momentsOf = (set) => facts().findLast((e) => e.type === "moments" && e.set === set) ?? null;

/**
 * Drill the set of moments `asked` for with its `configuration` on the working tree as it stands, or on
 * worktree `tree`'s (`hub/moments.mjs`), and record what it read; with a `trace`, each moment's kept in
 * a file beside the set's moments (`trace-<time>.f32`, `traceFile`), which its fact names.
 * One that could not be played is recorded with why (`undrilled`), so it is not taken for one that was.
 */
async function drillMoments(asked) {
  const { by, set, fighter, configuration, draws, nudge, trace, tree } = asked, kept = momentsOf(set), where = tree ? { tree: relative(ROOT, tree).replaceAll("\\", "/") } : {};
  const undrilled = (failed) => {
    console.error(`${set}'s moments were not drilled: ${failed}`);
    record({ type: "undrilled", at: now(), by, ...where, set, fighter, configuration, ...(draws ? { nudge } : {}), failed });
  };
  try {
    const at = tree ? repository(tree, ["hub/moments.mjs"]) : drilled, changed = at.uncommitted();
    const file = trace ? join(MOMENTS, set, `trace-${Date.now()}.f32`) : null;
    const { key: code, answer, moved } = await onOneCode(at, () => ranScript("hub/moments.mjs", { play: { fighter: configuration, opponents: kept.configurations, from: resolve(ROOT, MOMENTS, set), moments: kept.moments, ...(draws ? { draws, nudge } : {}), ...(trace ? { trace: { ...trace, file: resolve(ROOT, file) } } : {}) } }, tree ?? ROOT));
    if (moved) return undrilled("the working tree's code changed while they were played");
    const playings = answer.draws ?? (answer.played ? [answer.played] : null);
    if (!playings) return undrilled(answer.failed);
    if (file && !existsSync(resolve(ROOT, file))) return undrilled(`its tree's hub/moments.mjs keeps no trace in columns: move it to a newer commit`);
    const kept1 = draws ? { nudge, draws: playings } : { played: playings[0] };
    record({ type: "drilled", at: now(), by, commit: head(), code, ...where, ...(changed.length ? { changed } : {}), ...(file ? { trace: file.replaceAll("\\", "/") } : {}), set, fighter, configuration, read: drillRead(kept.moments, playings), ...kept1 });
  } finally { drilling.splice(drilling.indexOf(asked), 1); }
}

/**
 * Each set of moments kept (`POST /moments`), or set `set` alone, newest first: what it kept, by the
 * kind of step each moment was kept before; its nulls, each drill of it in draws (`NUDGE`), with
 * what each read and, where the set has a replay (below), the share of its falls of each kind the
 * null still comes to (`keeps`): near 1, a drill of the set credits a change; low, it cannot; and each other drill of it (`POST /drills`) with what it read (`drillRead`), what
 * moved from its first drill (`moved`) and from each null (`beside`, `drillsBeside`), moment by moment;
 * and, where the set has a replay of its moments with their steps' lifts (`replays`, a drill on committed
 * code), from the null
 * nudged where it parts from that replay (`parted`, `besideParted`): what a change is credited with.
 * Where its nulls on committed code are nudged at two leads or more before the kept rows, when each
 * moment's fall was decided, the same fall (`decided`, `decidedRead`): by how many of each kind each lead decided,
 * and each moment's lead, from the nulls of the newest code alone (`code`): draws pool where they play and read alike.
 * And the drills of it that could not be played, each with why (`undrilled`).
 */
function setsOf(set = null) {
  const all = facts(), drills = all.filter((e) => e.type === "drilled"), undrilled = all.filter((e) => e.type === "undrilled");
  return all.filter((e) => e.type === "moments" && (set === null || e.set === set)).reverse().map((e) => {
    const all = drills.filter((d) => d.set === e.set), nulls = all.filter((d) => d.draws), mine = all.filter((d) => !d.draws), first = mine[0];
    const exact = mine.findLast((d) => !d.changed && d.played[0]?.lifts && replays(e.moments, d.played));
    const fresh = nulls.filter((d) => !d.changed), newest = fresh.at(-1)?.code, decided = decidedRead(e.moments, fresh.filter((d) => d.code === newest));
    const playingsOf = (d) => d.draws ?? [d.played];
    /** A null's name: its nudge, m/s, and when it was given. */
    const nameOf = (d) => `${(Array.isArray(d.nudge) ? d.nudge : [d.nudge, "load"]).join(" m/s at ")}`;
    return { set: e.set, at: e.at, by: e.by, commit: e.commit, code: e.code, fighter: e.fighter, opponents: e.opponents, starts: e.starts, played: e.played,
      kept: Object.fromEntries(e.kinds.map((kind) => [kind, e.moments.filter((m) => m.kind === kind).length])),
      nulls: nulls.map((d) => ({ nudge: nameOf(d), at: d.at, commit: d.commit, code: d.code, ...(d.changed ? { changed: d.changed } : {}), draws: d.draws.length, read: d.read,
        ...(exact ? { keeps: Object.fromEntries(Object.keys(d.read).map((kind) => [kind, Math.round(100 * d.read[kind].fell[0] / exact.read[kind].fell[0]) / 100])) } : {}) })),
      ...(decided ? { decided: { code: newest, ...decided } } : {}),
      undrilled: undrilled.filter((d) => d.set === e.set).map(({ at, by, tree, fighter, nudge, failed }) => ({ at, by, tree, fighter, nudge, failed })),
      drills: mine.map((d) => ({ at: d.at, by: d.by, commit: d.commit, code: d.code, ...(d.changed ? { changed: d.changed } : {}), fighter: d.fighter, read: d.read,
        ...(d === first ? {} : { moved: drillsBeside(e.moments, playingsOf(first), playingsOf(d)) }),
        ...(nulls.length ? { beside: Object.fromEntries(nulls.map((n) => [nameOf(n), drillsBeside(e.moments, playingsOf(n), playingsOf(d))])) } : {}),
        ...(exact && d !== exact && d.played[0]?.lifts ? { parted: besideParted(e.moments, exact.played, nulls, d.played) } : {}) })) };
  });
}

/** Fighter `id`'s bouts of `bouts` against `opponent`, those that kept their lapses: against itself, from the left alone (`lapsesOf`). */
const playedAgainst = (bouts, opponent, id) => bouts.filter((b) => b.opponent === opponent && b.lapses && (opponent !== id || b.left));

/** Play the bouts `asked` for their lapses (`fighter` and each of `opponents` a configuration by its id), and record them with their decisions as a rating's are, a worktree's too: it stands unchanged on a commit of main's (`treeRefusal`), which its rows name. */
async function readLapses(asked, configurations) {
  const { by, fighter, opponents, starts, tree, dither = 0, rules, beside = null, fix } = asked, began = Date.now(), { signal } = stoppers.get(asked).stop;
  asked.playing = now();
  try {
    if (signal.aborted) return;
    // A worktree's bouts are its code's, played as a probe plays one: the main tree is not moved for them.
    const code = tree ? repository(tree, ["hub/play.mjs"]) : played, changed = code.uncommitted(), traced = TRACE;
    // The newest play kept of the same bouts: where some of them come out as they did, the rest are not played again.
    const last = playsOn(fighter, opponents, starts, rules).findLast((e) => (e.dither ?? 0) === dither), kept = last ? keptBouts(last) : null;
    const { key, answer, moved } = await onOneCode(code, () => bouts(configurations[fighter], opponents.map((id) => ({ id, configuration: configurations[id] })), starts, tree ?? ROOT, dither, signal, traced && !rules ? { fighter } : null, kept, rules));
    if (traced) await pruneTraced();
    if (signal.aborted) return console.error(`${fighter}'s lapses were stopped (DELETE /lapses/${fighter}): nothing of them kept`);
    if (moved) return console.error(`${fighter}'s lapses were not read: the working tree's code changed while they were played`);
    if (!answer.bouts) return console.error(`${fighter}'s lapses were not read: ${answer.refused ?? answer.failed}`);
    const read = Object.fromEntries(opponents.map((one) => [one, lapsesRead(playedAgainst(answer.bouts, one, fighter))]));
    // A fix's own set, played after its baseline's three, says what it is surely worse in; with one of them missing it says nothing.
    const plays = fix && beside ? playsOf(beside.fighter, opponents, starts, beside.code).plays : [], worse = plays.length && plays.every(Boolean)
      ? opponents.flatMap((one) => worseBeside(besidePlays(playedAgainst(answer.bouts, one, fighter), plays.map((play) => playedAgainst(keptBouts(play) ?? [], one, beside.fighter)))).map((said) => `against ${one}: ${said}`)) : null;
    record({ type: "lapses", at: now(), by, commit: head(), code: key, ...(tree ? { tree: relative(ROOT, tree).replaceAll("\\", "/") } : {}), ...(changed.length ? { changed } : {}), fighter, configurations, opponents,
      starts, dither, ...(rules ? { rules } : {}), ...(beside ? { beside } : {}), ...(worse ? { fix, worse } : {}), ...(answer.checked ? { same: { commit: last.same?.commit ?? last.commit, checked: answer.checked } } : {}), seconds: Math.round((Date.now() - began) / 1000), count: answer.bouts.length, read, bouts: answer.bouts });
    commit(`${fighter}'s lapses against ${opponents.join(", ")}, ${answer.bouts.length} bouts${answer.checked ? `, kept from ${last.commit.slice(0, 9)}: ${answer.checked} played again came out the same` : ""}`);
  } finally { reading.splice(reading.indexOf(asked), 1); stoppers.delete(asked); }
}

/** Withdraw fighter `id`'s lapses asked and waiting, and stop the one playing: what was withdrawn and what stopped. */
function stopLapses(id) {
  const withdrawn = [], stopped = [];
  for (const asked of reading.filter((one) => one.fighter === id)) {
    const { withdraw, stop } = stoppers.get(asked);
    if (withdraw()) {
      reading.splice(reading.indexOf(asked), 1);
      stoppers.delete(asked);
      withdrawn.push(asked);
    } else {
      stop.abort();
      stopped.push(asked);
    }
  }
  return { withdrawn, stopped, ...(stopped.length ? { kept: "nothing of a play stopped: its bouts are kept only once all are played" } : {}) };
}

/** Whether set `e` is fighter `id`'s against `opponents` at `starts`, on the main tree, by the rules `rules` sets (absent, the Arena's own). */
const sameSet = (id, opponents, starts, rules) => (e) => e.fighter === id && !e.tree && JSON.stringify(e.rules) === JSON.stringify(rules) && [...e.opponents].sort().join() === [...opponents].sort().join() && e.starts === starts;
/** Fighter `id`'s lapses kept of such a set (`sameSet`), on the main tree with nothing changed, in the order played. */
const playsOn = (id, opponents, starts, rules) => facts().filter((e) => e.type === "lapses" && !e.changed && sameSet(id, opponents, starts, rules)(e));

/**
 * The plays a set is read beside (`DITHERS`): fighter `id`'s lapses against `opponents` at `starts`, on the main tree's code `code` with
 * nothing changed, the newest of each dither (null, none) and, of those not kept, those being played or waiting their turn.
 */
function playsOf(id, opponents, starts, code) {
  const same = sameSet(id, opponents, starts), kept = playsOn(id, opponents, starts).filter((e) => e.code === code);
  const plays = DITHERS.map((dither) => kept.findLast((e) => (e.dither ?? 0) === dither) ?? null);
  return { plays, coming: DITHERS.filter((dither, k) => !plays[k] && reading.some((one) => same(one) && one.dither === dither && one.code === code)) };
}

/** About how long `count` bouts take here, minutes, from the newest reading, all of it played, of at least `play` bouts (a play's) that says how long it took: a smaller one is mostly its start; null, none does. */
function minutesFor(count, play) {
  const last = facts().findLast((e) => e.type === "lapses" && e.seconds && !e.same && e.count >= play);
  return last ? Math.round(last.seconds / last.count * count / 60) : null;
}

/**
 * Fighter `id`'s newest bouts that keep their lapses, by opponent: read together (`lapsesRead`), and each with the Arena link that plays it again.
 * A set read beside its baseline's plays (`POST /lapses`'s `beside`) is read beside them once the three are kept (`besidePlays`), and says
 * where its code is not theirs; a play of the main tree's code itself, once its three are kept, is read with them.
 * Against itself, a gap played from both sides is one bout seen from each of its two bodies, so it is read from the left alone: its two
 * sides (`mine`, `theirs`) each a body of every bout, and each error over bouts, not over a bout counted twice. `onMain`, those played on the
 * main tree's code alone, with nothing changed: a probe's worktree plays another fighter.
 */
function lapsesOf(id, onMain = false) {
  const all = facts(), { fighters } = pool(all), newest = new Map();
  for (const e of all) if (e.fighter === id && !(onMain && (e.tree || e.changed || e.rules))) {
    const against = e.type === "lapses" ? e.opponents : e.type === "tried" ? (keptBouts(e) ?? []).filter((b) => b.lapses).map((b) => b.opponent) : [];
    for (const opponent of against) if (!(newest.get(opponent)?.at >= e.at)) newest.set(opponent, e);
  }
  const rows = new Map();
  return Object.fromEntries([...newest].map(([opponent, e]) => {
    if (!rows.has(e)) rows.set(e, keptBouts(e) ?? []);
    const played = playedAgainst(rows.get(e), opponent, id), of = (one) => e.configurations?.[one] ?? (one === id ? e.configuration : undefined) ?? fighters.get(one), mine = of(id), theirs = of(opponent);
    const own = e.type === "lapses" && !e.beside && !e.tree && !e.changed && !e.rules, base = e.beside ?? (own ? { fighter: id, code: e.code } : null);
    const { plays } = base ? playsOf(base.fighter, e.opponents, e.starts, base.code) : { plays: [] }, kept = plays.filter(Boolean);
    const beside = !base || own && kept.length < DITHERS.length ? {} : { beside: { fighter: base.fighter, ...(e.code === base.code ? {} : { code: `not the baseline's: played on ${e.tree ?? "the main tree with changes"}, the plays on the main tree's ${base.code.slice(0, 9)}` }),
      ...(kept.length < DITHERS.length ? { waiting: `${kept.length} of its three plays kept` } : { rows: besidePlays(played, kept.map((one) => playedAgainst(keptBouts(one) ?? [], opponent, base.fighter))) }) } };
    return [opponent, { at: e.at, commit: e.commit, ...(e.rules ? { rules: e.rules } : {}), ...beside, read: lapsesRead(played),
      bouts: played.map((b) => ({ ...b, arena: new URL(boutSearch(b.left ? mine : theirs, b.left ? theirs : mine, b.gap, e.rules), GAME).href })) }];
  }));
}

/** Where a strip asked for is drawn (`hub/strip.mjs`): a folder named by what was asked, under `.tmp/strips/`. */
const STRIPS = resolve(ROOT, ".tmp/strips");

/** Draw the strip `asked` into `out`. */
async function drawStrip(asked, out) {
  const child = spawn(process.execPath, ["hub/strip.mjs"], { cwd: ROOT, stdio: ["pipe", "ignore", "inherit"] });
  child.stdin.end(JSON.stringify({ ...asked, out }));
  const code = await new Promise((done) => child.on("close", done));
  if (code !== 0) console.error(`a strip was not drawn (exit ${code}): ${JSON.stringify(asked.trial ? asked : { ...asked, left: fighterId(asked.left), right: fighterId(asked.right) })}`);
}

/** The fits the measuring command fits (`research/minds/fits.mjs`), and an entrant as it names one. */
const FITS = Object.freeze(["state-value", "walk-arrival-time", "search-order-prior", ...Object.values(STRIKE_OUTCOMES)]), ENTRANT = /^[\w.-]+\/[\w-]+\/[\w-]+,[\w-]+(\+[\w-]+\/[\w-]+)*$/;

/**
 * The environment of a script played in `cwd`, a checkout of the repository: the hub's own. In
 * another checkout than the hub's it is without the hub's build identity
 * (`scripts/build-identity.mjs`), so the script works out the identity of the code it plays.
 */
function environmentIn(cwd) {
  if (resolve(cwd) === resolve(ROOT)) return process.env;
  const elsewhere = { ...process.env };
  delete elsewhere.AUTO_RPG_BUILD_IDENTITY;
  return elsewhere;
}
/** Starts the Node script `args` name in `cwd`, a checkout of the repository. */
const nodeIn = (args, cwd) => spawn(process.execPath, args, { cwd, stdio: ["ignore", "pipe", "pipe"], env: environmentIn(cwd) });
/** The runs a route starts and logs (`hub/logged-runs.mjs`): a measure, a reading of the step's time, kept rows played again. */
const logged = new LoggedRuns({ root: ROOT, node: nodeIn, queue: (job, what, fix) => run(job, undefined, fix ? "fixes" : "jobs", fix ?? what), now });
/** The networks trained for whoever asks (`hub/trainings.mjs`). */
const trainings = new Trainings({ root: ROOT, runs: logged, now });
/** The Warrior the Crypt's fights are played with, but for his Mind, his skills and, where a set says so, what he holds. */
const WARRIOR = { body: "man", physique: {}, attributes: {}, loadout: ["empty", "empty"] };
/** Why the Crypt's fights do not take the Warrior's `skills` or his `party`'s Commander, or null. */
const cryptRefusal = ({ skills, party, loadout = WARRIOR.loadout }) => {
  const faults = party ? commanderFaults(COMMANDERS, party) : [];
  if (faults.length) return `party: ${faults.join("; ")}`;
  // The game passes over a skill it does not have, so a misspelt one would play another fighter unsaid.
  return skills && !variationsOf({ ...WARRIOR, loadout, skills }) ? "skills: one is not among those the Warrior is offered" : null;
};
/** Why the game does not take the Warrior `made`, whole or in part (`{ mind, skills, party }`), or null. */
const warriorRefusal = (made) => {
  const c = made.mind && { ...WARRIOR, loadout: made.loadout ?? WARRIOR.loadout, mind: made.mind, skills: made.skills ?? characterNamed(modelCharacter(WARRIOR.body)).skills };
  return cryptRefusal(made) ?? (c ? sealedRefusal(c) ?? boutRefusal(c) : null);
};
/** The rows the main checkout keeps of `evaluation`, by key. */
const keptRows = (evaluation) => rowStore(evaluation).rows;
/** The measuring command's arguments for the measure `asked`. */
const measureArgs = (asked) => ["research/minds/measure.mjs", ...asked.entrants, ...(asked.fits ? ["--fits", asked.fits.join(",")] : []),
  ...(asked.write ? ["--write"] : []), ...(asked.again ? ["--again"] : []), ...(asked.alone ? ["--alone"] : [])];
/** The body an entrant's name (`ENTRANT`) gives, and the variations it holds beside its character's. */
const namedHolding = (entrant) => { const [name, ...skills] = entrant.split("+"); return { body: name.split("/")[1], skills }; };
/** Whether `by` names whoever asks: a name, and not the hub's. */
const named = (by) => typeof by === "string" && by !== "" && by !== "hub";
/** What a call that does not say who asks is answered. */
const WHO = Object.freeze({ error: "say who you are: { by }" });

/** A fighter's bouts against one other at `starts` gaps from both sides, kept only by whoever asks (a skill's mirror, `hub/finish.mjs`): no fighter of the record played, so nothing of the ratings. */
const spar = (configuration, opponent, starts) => bouts(configuration, [opponent], starts);

/** The sets of the Crypt and its controls a request may name; one may list seeds instead. */
const SETS = ["diagnosis", "development", "wide", "reserved", "additional", "fresh", "arena", "cover", "single", "saves"];

/** A set of the Crypt as `POST /tasks/rootbound` asks it, not yet played: the route's refusal, or `start`, which has it played in its turn and answers; as a check of the fix `fix`, before all that waits.
 * `ended` is called once the set is over: its log's name, its commit, its hours and its `plays`, null where it did not end. */
function askCrypt({ by, set, mind, skills, party, loadout, changes, places, swings, fallen, moments, draws, tree = "." }, fix, ended = () => {}) {
  const answered = (status, body) => ({ status, body });
  if (!SETS.includes(set) && !/^\d+(,\d+)*$/.test(set)) return answered(400, { error: "Neither a Rootbound set nor seeds, 1112,1147", sets: SETS });
  if (loadout !== undefined && !(Array.isArray(loadout) && mind && set !== "arena" && !fallen && !moments && inFocus({ body: WARRIOR.body, loadout }))) return answered(400, { error: "loadout: what he holds, [left, right], of a fighter of hub/focus.json, with a whole mind, and only in the Crypt's own runs" });
  if (skills && set === "arena") return answered(400, { error: "The Arena pairs are played with the Warrior's own skills" });
  if (party && set === "arena") return answered(400, { error: "The Arena pairs have no Commander" });
  const kind = moments === true ? "steps" : KEPT.find((one) => one === moments), of = typeof moments === "string" && !kind ? moments : null;
  if (of !== null && !(/^[0-9a-f]{12}$/.test(of) && existsSync(join(ROOT, CRYPT_MOMENTS, of)))) return answered(400, { error: `moments: ${KEPT.join(", ")}, or a log that kept some, not ${of}` });
  if (draws !== undefined && !(of && Number.isInteger(draws) && draws >= 2 && draws <= 8)) return answered(400, { error: "draws: 2 to 8, and only of moments kept" });
  if ([places, swings, of || kind ? true : moments].some(asked => asked !== undefined && (typeof asked !== "boolean" || set === "arena")))
    return answered(400, { error: "places, swings, moments: true or false, and only in the Crypt" });
  if (fallen !== undefined && (fallen !== true || SETS.includes(set) || !mind || party || places || swings || moments || fix))
    return answered(400, { error: "fallen: true, of listed seeds and a whole mind, with no party, no recording and as no check of a fix" });
  const beside = of !== null && kindIn(join(ROOT, ".tmp/rootbound"), of) === "kicks";
  if (moments && (SETS.includes(set) || places || swings || (beside ? !Array.isArray(changes) : changes)))
    return answered(400, { error: "moments: of listed seeds and no other recording; kicks kept are played with each change alone beside none, any other with no change" });
  const refused = cryptRefusal({ skills, party, loadout }) ?? (mind ? sealedRefusal({ ...WARRIOR, mind }) : null);
  if (refused) return answered(400, { error: refused });
  if (fix && (moments || !changes)) return answered(400, { error: "changes: a fix is checked with it on and off, in a set and of no moments" });
  if (changes) {
    const fault = SETS.includes(set) ? "a set of listed seeds" : mixFault({ mind, skills, party, ...loadout && { loadout } }, changes, set.split(",").length,
      warriorRefusal);
    if (fault) return answered(400, { error: `changes: ${fault}` });
  }
  const checkout = logged.checkout(tree);
  if (!checkout) return answered(409, { error: `no checkout ${tree}` });
  // A fix is held to its own check alone, and so to no reading of a skill's before but the yes on its look.
  const early = orderRefusal(facts(), [skills, ...Array.isArray(changes) ? changes.map((change) => change?.skills) : []]
    .filter(Array.isArray).map((held) => ({ ...WARRIOR, ...loadout && { loadout }, skills: held })), { kind: fix || of || fallen ? "fights" : "crypt", root: checkout.path });
  if (early) return answered(409, { error: early });
  const refusal = checkout.refusal();
  if (refusal) return answered(409, { error: refusal });
  // What it plays is the game's code, so a commit of anything else while it waits does not stop it.
  const commit = checkout.commit(), gameCode = () => repository(checkout.path, LOADS).codeKey(), awaited = gameCode();
  const play = async log => {
    const began = Date.now();
    if (gameCode() !== awaited || checkout.refusal()) return log.say("Stopped: the game's code changed while waiting.");
    // The game the checkout plays, this hub's own driver, which says what a start keeps, and the Node that runs both.
    const code = [awaited, ...played.git(["hash-object", ...DRIVER, ...moments ? ["hub/crypt-moments.mjs"] : []]).split(/\s+/), process.version].join(" ");
    const asked = { code, mind, skills, party, loadout, changes, places, swings, fallen, moments: moments && { of, kind, folder: join(ROOT, CRYPT_MOMENTS, of ? "" : basename(log.file, ".log")) }, draws };
    log.say(JSON.stringify({ commit, set, fix, ...asked }));
    await log.play(["hub/rootbound.mjs", set, pathToFileURL(join(checkout.path, "/")).href, JSON.stringify(asked), join(ROOT, ".tmp/rootbound")], ROOT);
    await log.written();
    // The record keeps the Crypt's sets; one at a fallen skeleton is a study's, which records what it read of it.
    const read = fallen ? (await cryptRead(log.file)).read !== null : await recordCrypt(basename(log.file, ".log"), by, Math.round((Date.now() - began) / 1000));
    return read ? startsIn(log.file) : null;
  };
  const timed = facts().findLast((e) => e.type === "crypt" && e.seconds), minutes = timed && !SETS.includes(set) ? Math.round(timed.seconds / timed.read.starts * set.split(",").length / 60) : null;
  return { start: () => answered(202, logged.start("rootbound", { by, set, tree, commit, minutes }, BUDGET_HOURS, async log => {
    const began = Date.now();
    let plays = null;
    try { plays = await play(log) ?? null; } finally { ended({ log: basename(log.file, ".log"), commit, hours: (Date.now() - began) / 3600e3, plays }); }
  }, { fix })) };
}

/** A set of bouts as `POST /lapses` asks it, not yet played: the route's refusal, or `start`, which has it played in its turn and answers; as a check of the fix `fix`, before all that waits. */
function askLapses(body, fix) {
  const answered = (status, body) => ({ status, body }), { fighters } = pool(facts()), asConfiguration = (one) => configurationIn(fighters, one);
  const all = [body.fighter, ...Array.isArray(body.opponents) ? body.opponents : []].map(asConfiguration);
  if (all.length < 2 || all.includes(null)) return answered(400, { error: "{ by, fighter, opponents }: a fighter and those it meets, each a fighter of the record's id (GET /fighters) or a configuration { body, physique, attributes, loadout, skills, mind }" });
  if (body.starts !== undefined && !(Number.isInteger(body.starts) && body.starts >= 2)) return answered(400, { error: "starts: how many gaps its bouts start at, from both sides: a whole number, 2 or more" });
  const rules = body.rules && Object.fromEntries(Object.keys(BOUT_RULES).filter((rule) => rule in body.rules).map((rule) => [rule, body.rules[rule]]));
  if (rules && (body.beside !== undefined || Object.keys(rules).length === 0 || Object.keys(body.rules).some((rule) => !BOUT_RULES[rule]?.includes(body.rules[rule])))) {
    return answered(400, { error: `rules: of a set read beside no other, those not the Arena's own: ${Object.entries(BOUT_RULES).map(([rule, kinds]) => `${rule}, ${kinds.join(" or ")}`).join("; ")}` });
  }
  const { tree, refused } = treeAsked(body.tree);
  if (refused) return answered(400, { error: refused });
  const base = body.beside === undefined ? null : asConfiguration(body.beside);
  if (body.beside !== undefined && !base) return answered(400, { error: "beside: the fighter the set is read against, of the record's id or a configuration, its three plays (each gap moved by one of DITHERS, m) on the main tree's code" });
  // Refused as it is asked: its bouts would refuse it only once its turn came, and nothing but this server's own output said so.
  const mind = mindOf(all[0]), tuned = mind && tuningRefusal(mind);
  if (tuned) return answered(400, { error: `fighter: ${tuned}; a setting of a skill is played as a variation its \`skills\` name` });
  const lacking = fileRefusal(base ? [...all, base] : all);
  if (lacking) return answered(400, { error: lacking });
  if (fix && sealedRefusal(all[0])) return answered(400, { error: `fighter: a fix is a setting of its Mind, and ${sealedRefusal(all[0])}` });
  if (fix && (!base || fighterId(base) === fighterId(all[0]))) return answered(400, { error: "beside: a fix is checked beside the fighter without it" });
  const early = orderRefusal(facts(), base ? [...all, base] : all, { kind: fix ? "fights" : "bouts", root: tree ?? ROOT });
  if (early) return answered(409, { error: early });
  const [fighter, ...opponents] = all.map(fighterId), starts = body.starts ?? null, configurations = Object.fromEntries([...all, ...base ? [base] : []].map((c) => [fighterId(c), c]));
  const ask = (one) => {
    reading.push(one);
    const stop = new AbortController(), entry = { stop, withdraw: () => false };
    stoppers.set(one, entry);
    entry.withdraw = run(() => readLapses(one, configurations), LAPSES, fix ? "fixes" : LAPSES, fix);
  };
  return { start: () => {
    if (!base) { ask({ by: body.by, fighter, opponents, starts, ...(rules ? { rules } : {}), ...(tree ? { tree } : {}), since: now() }); return answered(202, { reading, then: `GET /lapses/${fighter}` }); }
    // Its baseline's plays on the main tree's code as it stands, those not kept or coming played first; the set itself, unless it is the first of them.
    const id = fighterId(base), code = played.worktreeKey(), { plays, coming } = playsOf(id, opponents, starts, code);
    const missing = DITHERS.filter((dither, k) => !plays[k] && !coming.includes(dither)), count = missing.length * opponents.length * gapsOf(starts).length * 2;
    for (const dither of missing) ask({ by: body.by, fighter: id, opponents, starts, dither, code, since: now() });
    const itself = !tree && fighter === id;
    if (!itself) ask({ by: body.by, fighter, opponents, starts, ...(tree ? { tree } : {}), beside: { fighter: id, code }, ...(fix ? { fix } : {}), since: now() });
    return answered(202, { reading, baseline: { fighter: id, code, kept: plays.filter(Boolean).length, coming: coming.length, playing: missing.length, bouts: count, minutes: count ? minutesFor(count, count / missing.length) : 0,
      said: `its baseline's three plays on the main tree's code: ${plays.filter(Boolean).length} kept, ${coming.length} coming, ${missing.length} played first (${count} bouts${!count ? "" : minutesFor(count, count / missing.length) === null ? ", how long not known until a reading of a play's size says how long it took" : `, about ${minutesFor(count, count / missing.length)} minutes, or a quarter of that where they come out as last kept`})${itself ? "; the set is the first of them" : ""}` },
      then: `GET /lapses/${fighter}` });
  } };
}

/** What asking for a play came to: its refusal, or its answer once started. */
const started = (asked) => asked.start?.() ?? asked;

/** What a fix may be checked by, by its route (`fixWorkflow`'s `plays`): each a play that reads a fighter with a change beside one without, and the `type` of the fact that says what it read. */
const CHECKS = {
  "/tasks/rootbound": { type: "crypt", ask: askCrypt, tried: ({ mind, skills, party, loadout, changes }) => mixes({ mind, skills, party, ...loadout && { loadout } }, changes).filter(({ on }) => on.length).map(warriorRefusal) },
  "/lapses": { type: "lapses", ask: askLapses, tried: ({ fighter }) => [ratings.panelRefusal(configurationIn(pool(facts()).fighters, fighter))] },
};

const skills = skillWorkflow({ root: ROOT, facts, boutsOf: keptBouts, record, commitRecord: commit, run, now, fight, spar });
/** The plain faults mended, each to be applied or refused (`hub/fix.mjs`). */
const mends = fixWorkflow({ facts, record, repo: played, now, plays: CHECKS, playing: (id) => [...run.running(), ...run.waiting()].some(({ what }) => what === id), resume: run.resume });

/** The Warrior of the Crypt as the game has him, whole, his Mind's Options written out for a change to name one. */
const HERO_MIND = defaultMind("man", EMPTY_LOADOUT);
const HERO = { mind: { ...HERO_MIND, options: optionsOf(HERO_MIND, partLookup) }, skills: characterNamed(modelCharacter("man")).skills, party: REFERENCE_BATTLE.party };
/** The studies: hypotheses tried towards a goal, on whichever contest it names (`hub/studies.ts`). */
const askSet = (asked, ended) => started(askCrypt(asked, undefined, ended));
const study = studies({ facts, record, now, contests: { crypt: cryptContest({ fighter: HERO, refused: warriorRefusal, ask: askSet }),
  fallen: fallenContest({ fighter: { mind: HERO.mind, skills: HERO.skills }, refused: warriorRefusal, ask: askSet }) } });

/** Each skill task whose time is up is closed (`hub/clock.mjs`), looked for every minute. */
setInterval(() => {
  try { skills.overdue(); } catch (error) { console.error(`a task whose time is up was not closed: ${error.stack ?? error}`); }
}, 60e3).unref();
/** What may still be asked of a task while a fix stands to be applied: nothing that plays. */
const QUIET = ["applied", "drop", "take", "withdraw", "report", "required", "met", "stop", "close"];

/** The longest a `GET /tasks/<id>?wait=` is held, in seconds. */
const WAIT_MOST = 600;
/**
 * **A skill task in brief** (`GET /tasks/<id>`, everything with `?full`): what it is, its step and
 * the one thing it waits on (`next`), its code's look, fight reading and whole games, and
 * its last few facts; the head punch's whole task was 133 KB, read each turn.
 */
const brief = ({ id, step, holder, error, measuring, measuringSaid, next, stopped, follows, requirements, held: unseen, input: { body, variation, cell, hub, due, worth, cause, bar, maxUntouched, regression, rising, feet, trade, with: held }, looked, strips, shows, fights, whole, facts: all }) => ({
  id, body, variation, requirements, ...(unseen ? { heldBack: unseen } : {}), cell, hub, due, worth, cause, ...(stopped ? { stopped } : {}), ...(follows ? { follows } : {}), maxUntouched, regression, rising, ...(bar ? { bar } : {}), ...(feet ? { feet } : {}), ...(trade !== null && trade !== undefined ? { trade } : {}), ...(held?.length ? { with: held } : {}), step, holder, error, measuring, measuringSaid, next, looked, strips, shows,
  fights, whole, facts: all.slice(-5), more: `GET /tasks/${id}?full: its instruction, its ${all.length} facts and its stages`,
});
/** What a look's file is served as: its strips, its counts and what its requirements were shown met by. */
const LOOK_TYPES = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm", ".json": "application/json", ".md": "text/markdown; charset=utf-8" };

const send = (response, status, body, type = "application/json") => {
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  response.end(type === "application/json" ? JSON.stringify(body) : body);
};
/** A request for a fighter the work is not on (`hub/focus.mjs`). */
class Unfocused extends Error {
  constructor(who) { super(`the work is not on ${who}, so nothing is played for it: whom it is on is the owner's to change, in hub/focus.json`); }
}
/** What a request says, refused where it names a fighter the work is not on. */
const bodyOf = async (request) => {
  let text = "";
  for await (const chunk of request) text += chunk;
  const asked = JSON.parse(text || "{}"), other = outside(asked, pool(facts()).fighters);
  if (other) throw new Unfocused(other);
  await loadPackages(asked);
  await loadKnown();
  return asked;
};

/**
 * Load the AIs from files of the fighters the record and its fixes name, since a request names them by id: one added since is found. One
 * that cannot be read is said and passed over, as if it were not here: it is no reason to play nothing else.
 */
async function loadKnown() {
  const known = [...everPlayed().values()].filter(sealedRefusal), checks = facts().filter((e) => e.type === "fix");
  await Promise.all([...known, ...checks].map((one) => loadPackages(one).catch((error) => console.error(error.message))));
}
await loadKnown();

createServer(async (request, response) => {
  try {
    const path = new URL(request.url, `http://localhost:${PORT}`).pathname, [, first, id, action] = path.split("/").map(decodeURIComponent);
    if (request.method === "GET" && path === "/") return send(response, 200, readFileSync(PAGE), "text/html; charset=utf-8");
    if (request.method === "GET" && path === "/tasks") return send(response, 200, [...mends.list(), ...study.list(), task, ...skills.list().map(listed)]);
    const due = request.method === "POST" ? standing(facts()) : null;
    if (due && !(first === "tasks" && QUIET.includes(action))) return send(response, 409, { error: `${due.id} harms nothing and is not applied: "${due.broken}". Nothing else is played until it is: GET /tasks/${due.id}` });
    const of = request.method === "POST" && first === "tasks" && !QUIET.includes(action) ? skills.list().find((one) => one.id === id)?.input : null;
    if (of && !inFocus({ body: of.body })) throw new Unfocused(of.body);
    if (path === "/tasks/rootbound") {
      const sets = ["set", "beside"].map((name) => new URL(request.url, `http://localhost:${PORT}`).searchParams.get(name));
      if (request.method === "GET" && sets.some(Boolean)) {
        const logs = sets.map((set) => /^[0-9a-f]{12}$/.test(set ?? "") ? join(ROOT, ".tmp/rootbound", `${set}.log`) : null), [set, beside] = await Promise.all(logs.map((log) => log && existsSync(log) ? startsIn(log) : null));
        return set && beside ? send(response, 200, readBeside(set, beside)) : send(response, 400, { error: "set and beside: each the log of a set kept" });
      }
      if (request.method === "GET") return send(response, 200, {
        id: "rootbound", sets: SETS, running: logged.running("rootbound"),
        steps: ["POST /tasks/rootbound { by, set, tree?, mind?, skills?, loadout?, party?, changes?, places?, swings?, fallen?, moments?, draws? }",
          "Optionally choose a worktree on a commit of main, a Warrior Mind config and, in the Crypt, all the skills he has, what he holds ([left, right]) and his party's Commander config.",
          "changes: [{ name, mind?, skills?, party? }] reads many changes from one set of listed seeds: each is what it sets of the mind, skills or party the request gives whole,",
          "is on in half the starts, and is read at the log's end as wins, time to clear (180 s where not won), falls and wins with no gap over 10 s, with it and without. Play those that win together once after.",
          "In the Crypt, places: true keeps, by decision, his places beside a body lying, the ways there and how each body lies: more log.",
          "In the Crypt, swings: true keeps every step his feet take, how far its path bends round the foot that bears and what it asks: more log.",
          "fallen: true plays the Warrior's whole mind against one skeleton lying limp on open ground, 90 s a start, and reads the life he takes from it, his falls and his kicks: far less luck in it than the Crypt.",
          "In the Crypt, moments: \"steps\" keeps a save from before each walk's step that lifts the foot just landed, and before a few ordinary ones, and says whose turn it was and why;",
          "moments: \"kicks\" keeps one from before each time he sets out to a low kick at a foe that is down.",
          "moments: <the log of such a set> plays those kept of the starts listed on for some seconds and says whether he fell, or, of kicks, with one of changes beside without, the life he took too; draws: 2 to 8 plays each as often, his body nudged another way round each time.",
          "The set saves plays two starts beside runs loaded from saves of them, and says whether and where the two part.",
          "A start a kept log holds, the same fighter on the same code, is read from it; one asked to keep more than it did is played.",
          "Read the returned log for each case's observations and result. What a set came to is in the record as it ends, named by its log.",
          "GET /tasks/rootbound?set=<a log's name>&beside=<another's> reads two sets played, whatever their code, start by start, and plays nothing.",
          "POST /tasks/rootbound { by, record: <a log's name> } records what a set played before came to."],
      });
      if (request.method === "POST") {
        const asked = await bodyOf(request), { by, record: past } = asked;
        if (!named(by)) return send(response, 400, WHO);
        if (past !== undefined) return /^[0-9a-f]{12}$/.test(past) && await recordCrypt(past, by) ? send(response, 200, facts().find((e) => e.type === "crypt" && e.set === past))
          : send(response, 400, { error: `record: a log of a set played to its end with its reading, not ${past}` });
        const answer = started(askCrypt(asked));
        return send(response, answer.status, answer.body);
      }
    }
    if (path === "/tasks/robbed") {
      if (request.method === "GET") return send(response, 200, { id: "robbed", running: logged.running("robbed"), steps: ROBBED_STEPS });
      if (request.method === "POST") {
        const asked = await bodyOf(request);
        if (!named(asked.by)) return send(response, 400, WHO);
        const answer = askRobbed(logged, asked);
        return send(response, answer.status, answer.body);
      }
    }
    // Pressure needs observations between decisions, including from fights against entrants with no Option report.
    if (path === "/tasks/pressure" && request.method === "GET") return send(response, 200, {
      id: "pressure", running: logged.running("pressure"),
      steps: ["POST /tasks/pressure { by, pairs: [[entrant, entrant]], gaps, split: train|test|final }",
        "POST /measures { by, fits: ['pressure'], records: [run ids] }",
        "POST /tasks/pressure { by, replay: test id, minds: [preset ids] } for matched three-second forks.",
        "Compare full bouts on fresh starts with split final."],
    });
    const measures = request.method === "POST" && path === "/measures" ? await bodyOf(request) : null;
    if (measures?.balance !== undefined) {
      const { by, body, balance, fits, write, hours = BUDGET_HOURS } = measures;
      if (!named(by)) return send(response, 400, WHO);
      const runs = INSTALL.filter(one => one.of?.includes("balance") && one.prices);
      if (!HUMANOID_MODELS.includes(body) || typeof balance !== "string" || !Object.hasOwn(BALANCE_VARIATIONS, balance)
        || write !== true || !Array.isArray(fits) || !fits.length || !fits.every(name => runs.some(one => one.run === name))
        || !(Number.isFinite(hours) && hours > 0 && hours <= BUDGET_HOURS))
        return send(response, 400, { error: `Expected a humanoid body, balance variation, write: true and fits from ${runs.map(one => one.run).join(", ")}` });
      const early = orderRefusal(facts(), [{ body, skills: [`balance/${balance}`] }], { kind: "fights", root: ROOT });
      if (early) return send(response, 409, { error: early });
      const measuring = logged.start("measures", { by, body, balance, fits, write }, hours, async log => {
        for (const one of runs) if (fits.includes(one.run)) {
          const file = `${log.file}.${one.run}.json`;
          if (await log.play(one.args({ body, skill: "balance", variation: balance, file }), ROOT) !== 0) return;
        }
      });
      return send(response, 202, { measuring, then: "GET /measures" });
    }
    if (request.method === "POST" && (path === "/tasks/pressure" || measures?.fits?.includes?.("pressure"))) {
      const { by, pairs, gaps, split, records, fits, replay, minds, hours = BUDGET_HOURS } = measures ?? await bodyOf(request);
      if (!named(by)) return send(response, 400, WHO);
      const list = (values, max, valid) => Array.isArray(values) && values.length > 0 && values.length <= max && values.every(valid);
      const entrant = value => typeof value === "string" && /^[a-z0-9-]+\/[a-z-]+\/[a-z-]+,[a-z-]+$/.test(value);
      const record = value => typeof value === "string" && /^[a-f0-9]{12}$/.test(value);
      const valid = measures ? Array.isArray(fits) && fits.length === 1 && list(records, 40, record)
        : replay ? record(replay) && list(minds, 4, value => typeof value === "string" && /^[a-z0-9-]+$/.test(value))
        : ["train", "test", "final"].includes(split) && list(pairs, 16, pair => Array.isArray(pair) && pair.length === 2 && pair.every(entrant))
          && list(gaps, 24, gap => Number.isFinite(gap) && gap >= 1 && gap <= 10);
      if (!valid || !(Number.isFinite(hours) && hours > 0 && hours <= BUDGET_HOURS))
        return send(response, 400, { error: "See GET /tasks/pressure for the capture and fit arguments" });
      const asked = measures ? { by, records } : replay ? { by, replay, minds } : { by, pairs, gaps, split };
      const queued = logged.start("pressure", asked, hours, async log => {
        const id = basename(log.file, ".log");
        await log.play(["research/minds/pressure-run.mjs", JSON.stringify({ ...asked, id })], ROOT);
      });
      return send(response, 202, queued);
    }
    if (request.method === "GET" && first === "looks") {
      const file = resolve(LOOKS, relative("looks", path.slice(1))), type = LOOK_TYPES[extname(file)];
      if (!file.startsWith(LOOKS + "\\") && !file.startsWith(LOOKS + "/") || !type || !existsSync(file)) return send(response, 404, { error: "not found" });
      return send(response, 200, readFileSync(file), type);
    }
    if (request.method === "GET" && path === "/hub") return send(response, 200, { name: HUB, last: lastAt() });
    if (request.method === "GET" && path === "/ratings") return send(response, 200, ratingHistory(facts()));
    if (request.method === "GET" && path === "/ratings/latest") return send(response, 200, Object.fromEntries(ratingsOf(facts())));
    if (request.method === "GET" && path === "/parts") return send(response, 200, partValues(facts()));
    if (request.method === "GET" && path === "/ratings/intervals") return send(response, 200, Object.fromEntries(ratingIntervals(facts())));
    if (request.method === "GET" && path === "/compute") {
      const { fighters } = pool(ofEra(facts()));
      if (!baselining && [...fighters.values()].some((configuration) => !baselines.has(bodyKey(configuration)))) { baselining = true; run(measureBaselines); }
      return send(response, 200, Object.fromEntries([...computeOf(facts())].map(([fighter, times]) => {
        const configuration = fighters.get(fighter), baseline = configuration && baselines.get(bodyKey(configuration));
        return [fighter, { times, within: computeIntervals(facts()).get(fighter) ?? null, ms: baseline === undefined ? null : times * baseline }];
      })));
    }
    if (request.method === "POST" && path === "/compute") {
      const { by, fighters: ids } = await bodyOf(request), { fighters } = pool(ofEra(facts()));
      if (!named(by)) return send(response, 400, WHO);
      if (!Array.isArray(ids) || !ids.length || !ids.every((id) => fighters.has(id))) return send(response, 400, { error: "{ by, fighters }: the ids of the era's fighters (GET /ratings) whose compute is read again" });
      run(() => measureAll(ids.map((id) => [id, fighters.get(id)])));
      return send(response, 202, { queued: ids, then: "GET /compute" });
    }
    if (request.method === "GET" && path === "/frontier") return send(response, 200, frontierOf(facts()));
    if (request.method === "GET" && path === "/frontier/below") return send(response, 200, Object.fromEntries(belowFrontier(facts())));
    if (request.method === "GET" && first === "bouts" && id) return send(response, 200, boutsOf(id));
    if (request.method === "GET" && path === "/fighters") return send(response, 200, fighterNames(facts()));
    if (request.method === "GET" && path === "/lapses") return send(response, 200, reading);
    if (request.method === "GET" && path === "/moments") return send(response, 200, { now: drilling, sets: setsOf() });
    if (request.method === "GET" && first === "moments" && id) return send(response, 200, setsOf(id)[0] ?? { error: `no set of moments called ${id}` });
    // Started, the hub plays, writes and commits nothing (the owner: "starting the hub must not start any work"): what it stopped in goes on only when asked here.
    if (request.method === "POST" && path === "/resume") {
      const body = await bodyOf(request);
      if (!named(body.by)) return send(response, 400, WHO);
      // The frontier search goes on with them, where a restart stopped one.
      const answer = skills.resume(), searching = search.resume(), studied = study.resume(), trained = trainings.resume();
      return send(response, answer.status, { ...answer.body, ...searching ? { search: "the frontier search goes on: GET /frontier/search" } : {}, ...studied.length ? { studies: studied } : {}, ...trained.length ? { trainings: trained } : {} });
    }
    if (path === "/frontier/search") {
      if (request.method === "GET") return send(response, 200, search.shown());
      const body = await bodyOf(request);
      if (!named(body.by)) return send(response, 400, WHO);
      const since = request.method === "POST" ? unread(VERSION_DATA) : [];
      if (since.length) return send(response, 409, { error: `the hub has not read ${since.join(", ")}, made since it started: start it again, or the search refuses every fighter on them` });
      const answer = request.method === "POST" ? search.start(body) : request.method === "DELETE" ? search.stop(body.by) : { status: 404, body: { error: "not found" } };
      return send(response, answer.status, answer.body);
    }
    if (request.method === "GET" && path === "/running") return send(response, 200, run.running());
    if (request.method === "GET" && path === "/waiting") return send(response, 200, run.waiting());
    if (request.method === "GET" && path === "/probes") return send(response, 200, skills.probesListed());
    if (request.method === "POST" && (path === "/probes/pause" || path === "/probes/resume")) {
      const { by } = await bodyOf(request), listed = path === "/probes/pause" ? skills.pauseList(by) : skills.resumeList(by);
      return send(response, listed.status, listed.body);
    }
    if (request.method === "GET" && path === "/measures") return send(response, 200, logged.running("measures"));
    if (request.method === "GET" && path === "/predictors")
      return send(response, 200, { running: logged.running("predictors"), reading: existsSync(PREDICTORS) ? JSON.parse(readFileSync(PREDICTORS, "utf8")) : null,
        stale: staleFits(ROOT) });
    if (request.method === "GET" && path === "/step-times") return send(response, 200, logged.running("step-times"));
    if (request.method === "POST" && path === "/step-times") {
      const body = await bodyOf(request);
      if (!named(body.by)) return send(response, 400, WHO);
      const answer = askStepTimes(logged, body);
      return send(response, answer.status, answer.body);
    }
    if (request.method === "GET" && path === "/throws") return send(response, 200, logged.running("throws"));
    if (request.method === "POST" && path === "/throws") {
      const asked = await bodyOf(request);
      if (!named(asked.by)) return send(response, 400, WHO);
      const answer = askThrows(logged, asked, facts());
      return send(response, answer.status, answer.body);
    }
    if (first === "trainings") {
      if (request.method === "GET") return id === undefined ? send(response, 200, trainings.ids().map((one) => trainings.shown(one)))
        : trainings.ids().includes(id) ? send(response, 200, trainings.shown(id, 20)) : send(response, 404, { error: `no training ${id}` });
      if (!(request.method === "POST" && id === undefined || request.method === "DELETE" && id !== undefined)) return send(response, 404, { error: "not found" });
      const body = await bodyOf(request);
      if (!named(body.by)) return send(response, 400, WHO);
      const answer = request.method === "POST" ? trainings.open(body) : trainings.stop(id, body.by);
      return send(response, answer.status, answer.body);
    }
    if (request.method === "GET" && path === "/replays") return send(response, 200, logged.running("replays"));
    if (request.method === "POST" && path === "/replays") {
      const body = await bodyOf(request);
      if (!named(body.by)) return send(response, 400, WHO);
      const answer = askReplay(logged, keptRows, body);
      return send(response, answer.status, answer.body);
    }
    if (request.method === "GET" && path === "/opportunities") return send(response, 200, logged.running("opportunities"));
    if (request.method === "POST" && path === "/opportunities") {
      const { by, entrants, variation, limb, bank, compare, count = 32, split = "develop" } = await bodyOf(request);
      if (!named(by)) return send(response, 400, WHO);
      const strike = name => typeof name === "string" && /^[a-z][a-z-]*\/[a-z][a-z-]*$/.test(name);
      if (!Array.isArray(entrants) || ![1, 2].includes(entrants.length)
        || !entrants.every(one => typeof one === "string" && ENTRANT.test(one) && !one.startsWith("-"))
        || !strike(variation) || compare !== undefined && !strike(compare)
        || typeof limb !== "string" || !/^[a-z][a-z.-]*$/.test(limb)
        || bank !== undefined && (typeof bank !== "string" || !/^[0-9a-f]{7,40}$/.test(bank))
        || !Number.isSafeInteger(count) || count < 1 || !["develop", "confirm"].includes(split))
        return send(response, 400, { error: "expected entrants, variation, limb and optionally compare, count, split (develop or confirm), bank" });
      const early = orderRefusal(facts(), entrants.map((one) => { const { body, skills } = namedHolding(one); return { body, skills: [...skills, variation, ...(compare ? [compare] : [])] }; }), { kind: "fights", root: ROOT });
      if (early) return send(response, 409, { error: early });
      const asked = { by, entrants, variation, limb, compare, bank, count, split };
      const queued = logged.start("opportunities", asked, BUDGET_HOURS, async log => {
        const make = ["research/minds/bank.mjs", ...entrants, "--every", "10", "--bouts", String(FIGHT_BOUTS)];
        if (!bank && await log.play(make, ROOT) !== 0) return;
        await log.play(["research/skills/opportunities.mjs", JSON.stringify(asked)], ROOT);
      });
      return send(response, 202, { queued, then: "GET /opportunities" });
    }
    if (request.method === "GET" && path === "/explore") return send(response, 200, { running: logged.running("explore") });
    if (request.method === "POST" && path === "/explore") {
      const { by, body, loadout = ["empty", "empty"], share = 0.1, hours = BUDGET_HOURS } = await bodyOf(request);
      if (!named(by)) return send(response, 400, WHO);
      if (typeof body !== "string" || !Array.isArray(loadout) || !(share > 0 && share < 1) || !(hours > 0 && hours <= BUDGET_HOURS))
        return send(response, 400, { error: `{ by, body, loadout, share, hours }: the body and loadout whose frontier plays; share, of its decisions explored, above 0 and below 1; hours up to ${BUDGET_HOURS}` });
      if (!TRACE) return send(response, 409, { error: "the hub records no bout: AUTO_RPG_HUB_TRACE=0" });
      const front = frontierOf(facts()).filter((e) => e.configuration.body === body && e.configuration.loadout.join() === loadout.join());
      if (!front.length) return send(response, 409, { error: `the frontier holds no fighter of ${body} with ${loadout.join(" and ")}` });
      const queued = logged.start("explore", { by, body, loadout, share, fighters: front.map((e) => e.fighter) }, hours, async (log) => {
        for (const { fighter, configuration } of front) {
          const opponents = opponentsOf(configuration), answer = await bouts(configuration, opponents, null, ROOT, 0, undefined, { fighter, explore: share });
          log.say(`${fighter} against ${opponents.map((o) => o.id).join(", ")}, exploring ${share}: ${answer.failed ?? answer.refused ?? `${answer.bouts?.length ?? 0} bouts recorded`}`);
          await pruneTraced();
        }
      });
      return send(response, 202, { queued, then: "GET /explore" });
    }
    if (request.method === "POST" && path === "/predictors/version") {
      const { by, assets, local = false } = await bodyOf(request);
      if (!named(by)) return send(response, 400, WHO);
      if (!Array.isArray(assets) || typeof local !== "boolean") return send(response, 400, { error: "{ by, assets, local }: the assets the new version holds, each key@version, one a key; local, whether it is kept on this machine alone (hub/versions.mjs), its assets a local version's too" });
      const then = local ? "a fighter proposed with it as its data is rated; the game never lists it" : "commit it while GET /running is empty, then start the hub again: until then it leaves a fighter on it off the frontier and starts no search";
      try { return send(response, 201, { version: versionOf(assets, ROOT, local ? null : VERSIONS), then }); }
      catch (error) { return send(response, 400, { error: error.message }); }
    }
    if (request.method === "POST" && path === "/predictors") {
      const { by, body, loadout, write = false, curves, rows = false, features, bearing, prior, before, fits, grow, like, hours = BUDGET_HOURS } = await bodyOf(request);
      if (!named(by)) return send(response, 400, WHO);
      const curvesAsked = curves === undefined || Array.isArray(curves) && curves.length > 0 && curves.every((key) => typeof key === "string" && /^[a-z-]+$/.test(key));
      if (typeof body !== "string" || !Array.isArray(loadout) || typeof write !== "boolean" || !curvesAsked || typeof rows !== "boolean"
        || !(features === undefined || features === "man" || features === "body") || !(bearing === undefined || bearing === "around" || bearing === "facing") || !(prior === undefined || prior === "lines")
        || !(before === undefined || typeof before === "string" && !Number.isNaN(Date.parse(before)))
        || !(fits === undefined || curves === undefined && Array.isArray(fits) && fits.length > 0 && fits.every((key) => typeof key === "string" && /^[a-z-]+$/.test(key)))
        || !(like === undefined || curves === undefined && typeof like === "string")
        || !(grow === undefined || curves === undefined && grow !== null && typeof grow === "object" && !Array.isArray(grow))
        || !(hours > 0 && hours <= BUDGET_HOURS)) {
        const asked = "the body and loadout whose rated bouts' rows are read; write, whether a data version is made of the refits;"
          + " curves, the fits whose learning curves are read instead; rows, whether the rows the fits read are written to .cache/rows/;"
          + " features, man or body, the state feature set the fits read on the rows recorded with a body's readings;"
          + " bearing, around or facing, which of the two the state's and the strikes' fits read, on the rows that hold both;"
          + " prior, lines, the prior read of each Option beside the others on offer; before, an ISO time, only the rows recorded by then read;"
          + " fits, the predictors a refit refits alone; grow, what each grows its trees by over its own ({ \"lambdaPerRow\": true }), a refit's;"
          + " like, a fighter: only the pairings of those that set their strikes as it does are read, never rated ones too, and the strikes' fits read their strikes alone";
        return send(response, 400, { error: `{ by, body, loadout, write, curves, rows, features, bearing, prior, before, fits, grow, like, hours }: ${asked}, hours up to ${BUDGET_HOURS}` });
      }
      if (logged.running("predictors")) return send(response, 409, { error: "a predictors run plays now: GET /predictors" });
      const fighters = like === undefined ? pool(facts()).fighters : everPlayed(), group = JSON.stringify([body, loadout]);
      if (like !== undefined && !fighters.has(like)) return send(response, 400, { error: `like: the hub knows no fighter ${like}` });
      const shut = sealed([fighters.get(like)]);
      if (shut) return send(response, 400, { error: `like: ${shut}` });
      const strikers = like && [...fighters].filter(([, one]) => strikesAsSet(one) === strikesAsSet(fighters.get(like))).map(([id]) => id);
      const names = (await matchupsWhere((_, protocol) => protocol === "hub")).filter((one) => recordGroup(fighters, one.ids) === group && (!strikers || one.ids.some((id) => strikers.includes(id)))).map((one) => one.name);
      if (!names.length) return send(response, 409, { error: `the record holds no rated bouts of ${body} with ${loadout.join(" and ")}: the hub records them unless AUTO_RPG_HUB_TRACE=0` });
      const queued = logged.start("predictors", { by, body, loadout, write, rows, ...curves ? { curves } : {}, ...features ? { features } : {}, ...bearing ? { bearing } : {},
        ...prior ? { prior } : {}, ...before ? { before } : {}, ...fits ? { fits } : {}, ...grow ? { grow } : {}, ...like ? { like } : {}, pairings: names.length }, hours,
        (log) => log.play(["hub/predictors.mjs", ...features ? ["--features", features] : [], ...bearing ? ["--bearing", bearing] : [], ...prior ? ["--prior", prior] : [], ...before ? ["--before", before] : [], ...fits ? ["--fits", fits.join(",")] : [], ...grow ? ["--grow", JSON.stringify(grow)] : [], ...strikers ? ["--strikers", strikers.join(",")] : [], ...rows ? ["--rows"] : [], ...curves ? ["--curves", curves.join(",")] : write ? ["--write"] : [], ...names], ROOT),
        // It plays no bout and times nothing: beside the queue, so the search's bouts play on the threads its fits leave.
        { beside: true });
      return send(response, 202, { reading: queued, then: "GET /predictors" });
    }
    if (request.method === "POST" && path === "/measures") {
      const body = measures, { fits, forks, only, on, nudges, rival, bouts, hours = BUDGET_HOURS } = body, fighters = everPlayed();
      const entrants = body.entrants, whole = on !== undefined && Array.isArray(entrants) && entrants.every((one) => fighters.has(one));
      const beside = rival === undefined ? null : configurationIn(fighters, rival);
      if (!named(body.by)) return send(response, 400, WHO);
      if (!Array.isArray(entrants) || entrants.length < 1 || entrants.length > 2 || !whole && !entrants.every((one) => typeof one === "string" && ENTRANT.test(one) && !one.startsWith("-"))
        || on !== undefined && !(Number.isSafeInteger(forks) && forks > 0 && on > 0 && on <= 10 && only === undefined && fits === undefined)
        || nudges !== undefined && !(on !== undefined && Number.isSafeInteger(nudges) && nudges > 0)
        || rival !== undefined && !(on !== undefined && beside)
        || bouts !== undefined && !(forks && Number.isSafeInteger(bouts) && bouts > 0)
        || fits !== undefined && !(Array.isArray(fits) && fits.length > 0 && fits.every((one) => FITS.includes(one))) || !(hours > 0 && hours <= BUDGET_HOURS)
        || forks !== undefined && forks !== true && !(Number.isSafeInteger(forks) && forks > 0)
        || only !== undefined && !(forks && typeof only === "string" && /^[a-z][a-z/. -]*$/.test(only)))
        return send(response, 400, { error: `{ by, entrants, fits, write, again, alone, forks, only, on, nudges, rival, bouts, hours }: one or two entrants (mind/body/left,right, any +skill/variation after), fits of ${FITS.join(", ")}, forks true or a whole number of states, only (with forks) what the names of the Options forced begin with, on (with forks a number, and then entrants may be fighters' ids) the seconds every fork is played on to, 10 at most, under nudges nudges, rival (with on) a fighter, its id or its configuration, whose Mind is asked at each state too, only the states where the two take different Options forked, those two, bouts (with forks) how many of the matchup's bouts from each side its bank plays, all unless given, hours up to ${BUDGET_HOURS}` });
      const shut = sealed([...entrants.map((one) => fighters.get(one)), beside]);
      if (shut) return send(response, 400, { error: shut });
      const early = orderRefusal(facts(), [...entrants.map((one) => fighters.get(one) ?? namedHolding(one)), ...(beside ? [beside] : [])], { kind: "fights", root: ROOT });
      if (early) return send(response, 409, { error: early });
      const asked = { by: body.by, entrants, ...(fits ? { fits } : {}), write: body.write === true, again: body.again === true, alone: body.alone === true, ...(forks ? { forks } : {}), ...(only ? { only } : {}), ...(on ? { on, nudges } : {}), ...(beside ? { rival: fighterId(beside) } : {}), ...(bouts ? { bouts } : {}) };
      // Its bank first where asked: the matchup's bouts played into the record with every tenth decision saved, each save's own pick forked under four nudges, its first decisions forked whole; or, with `only`, the Options so named alone, wherever on offer; or, with `on`, every Option of each state its first decided, on to one clock.
      const given = whole ? entrants.map((one) => argumentOf(entrantOf(fighters.get(one), one))) : entrants;
      const states = forks === true ? [] : ["--states", String(forks)], bank = ["research/minds/bank.mjs", ...given, "--every", "10", ...(bouts ? ["--bouts", String(bouts)] : [])], fork = ["research/minds/fork-bank.mjs", ...given];
      const banked = [bank, ...(on ? [[...fork, "--on", String(on), ...states, ...(nudges ? ["--nudges", String(nudges)] : []), ...(beside ? ["--rival", argumentOf(entrantOf(beside, fighterId(beside)))] : [])]] : only ? [[...fork, "--only", `^${only}`, ...states]] : [[...fork, "--pick", ...states], [...fork, "--before", "0", "--nudge", "0", "--nudges", "1"]])];
      const queued = logged.start("measures", asked, hours, async (log) => {
        for (const args of forks ? banked : []) if (await log.play(args, ROOT) !== 0) return;
        if (!only && !on) await log.play(measureArgs(asked), ROOT);
      });
      return send(response, 202, { measuring: queued, then: "GET /measures" });
    }
    if (request.method === "GET" && first === "lapses" && id && action === "options") {
      const data = new URL(request.url, `http://localhost:${PORT}`).searchParams.get("data") ?? Object.keys(VERSION_DATA).findLast((key) => key.startsWith("state-value@"))?.split("@")[1];
      const args = ["hub/said.mjs", id, "--data", data];
      if (!everPlayed().has(id)) return send(response, 404, { error: `the hub knows no fighter ${id}` });
      const shut = sealed([everPlayed().get(id)]);
      if (shut) return send(response, 400, { error: shut });
      if (!Object.hasOwn(VERSION_DATA, `state-value@${data}`)) return send(response, 400, { error: "options?data=<version>: a data version that holds a state value" });
      const { exit, out, err } = await ran(args, () => spawn(process.execPath, args, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] }));
      return exit === 0 ? send(response, 200, { data, options: JSON.parse(out) }) : send(response, 500, { error: errorLine({ err, exit }) });
    }
    if (request.method === "GET" && first === "lapses" && id) return send(response, 200, lapsesOf(id));
    if (request.method === "DELETE" && first === "lapses" && id) return send(response, 200, stopLapses(id));
    if (request.method === "POST" && (path === "/moments" || path === "/drills")) {
      const body = await bodyOf(request), { fighters } = pool(facts());
      if (!named(body.by)) return send(response, 400, WHO);
      const asConfiguration = (one) => configurationIn(fighters, one);
      if (path === "/moments") {
        const all = [body.fighter, ...Array.isArray(body.opponents) ? body.opponents : []].map(asConfiguration), kinds = body.kinds ?? Object.keys(KINDS);
        if (all.length < 2 || all.includes(null)) return send(response, 400, { error: "{ by, fighter, opponents, starts, kinds }: a fighter and those it meets, each a fighter of the record's id (GET /fighters) or a configuration { body, physique, attributes, loadout, skills, mind }" });
        if (body.starts !== undefined && !(Number.isInteger(body.starts) && body.starts >= 2)) return send(response, 400, { error: "starts: how many gaps its bouts start at, from both sides: a whole number, 2 or more" });
        if (!Array.isArray(kinds) || !kinds.length || !kinds.every((kind) => kind in KINDS)) return send(response, 400, { error: `kinds: the kinds of row its moments are kept before, of ${Object.keys(KINDS).join(", ")}` });
        // Refused as it is asked, as a set of bouts is (`/lapses`).
        const shut = sealed(all);
        if (shut) return send(response, 400, { error: `fighter: ${shut}` });
        const tuned = all.map((c) => tuningRefusal(mindOf(c))).find(Boolean);
        if (tuned) return send(response, 400, { error: `fighter: ${tuned}; a setting of a skill is played as a variation its \`skills\` name` });
        const early = orderRefusal(facts(), all, { kind: "fights", root: ROOT });
        if (early) return send(response, 409, { error: early });
        const [fighter, ...opponents] = all.map(fighterId), set = `${fighter}-${Date.now().toString(36)}`, asked = { by: body.by, keep: set, fighter, opponents, starts: body.starts ?? null, kinds, set, since: now() };
        drilling.push(asked);
        drill(() => keepMoments(asked, Object.fromEntries(all.map((c) => [fighterId(c), c]))));
        return send(response, 202, { now: drilling, then: `GET /moments/${set}` });
      }
      const kept = typeof body.moments === "string" ? momentsOf(body.moments) : null;
      if (!kept) return send(response, 400, { error: "{ by, moments, fighter }: a set of moments kept (GET /moments), and the fighter played from them in its fighter's place, of the record's id or a configuration of the same body; its own fighter where none is given" });
      const configuration = body.fighter === undefined ? kept.configurations[kept.fighter] : asConfiguration(body.fighter);
      if (!configuration || bodyKey(configuration) !== bodyKey(kept.configurations[kept.fighter]))
        return send(response, 400, { error: "fighter: of the record's id or a configuration, of the same body, physique, attributes, loadout and front foot as the fighter its moments were kept of" });
      const shut = sealed([configuration]);
      if (shut) return send(response, 400, { error: `fighter: ${shut}` });
      const tuned = tuningRefusal(mindOf(configuration));
      if (tuned) return send(response, 400, { error: `fighter: ${tuned}; a setting of a skill is played as a variation its \`skills\` name` });
      if (body.draws !== undefined && !(Number.isInteger(body.draws) && body.draws >= 2 && body.draws <= 8)) return send(response, 400, { error: "draws: a null, each moment played that many times nudged (2 to 8), on the code that kept them" });
      const nudge = [body.nudge ?? NUDGE, body.at ?? "load"];
      if (!(Number.isFinite(nudge[0]) && nudge[0] > 0 && nudge[0] <= 0.1) || !(["load", "landing"].includes(nudge[1]) || Number.isFinite(nudge[1]) && nudge[1] >= 0))
        return send(response, 400, { error: `nudge, at: a null's nudge, m/s (0 to 0.1), given as each moment loads ("load"), that many s (0 or more) before its kept row's time, or as a kept step lands ("landing")` });
      if (nudge[1] === "landing" && kept.moments.some((moment) => KINDS[moment.kind]?.of !== "lift"))
        return send(response, 400, { error: `at: "landing" is a kept step's, and set ${kept.set} holds moments kept before other rows` });
      // A trace: each moment's state tick by tick, a few seconds of it, at up to forty dotted paths, as a probe's trace reads a trial's.
      const { trace } = body, words = (x, most) => Array.isArray(x) && x.length > 0 && x.length <= most && x.every((one) => typeof one === "string" && one.length > 0 && one.length <= 200);
      if (trace !== undefined && (body.draws !== undefined || typeof trace !== "object" || !words(trace.paths, 40) || (trace.every !== undefined && !(Number.isInteger(trace.every) && trace.every >= 1))
        || (trace.seconds !== undefined && !(Number.isFinite(trace.seconds) && trace.seconds > 0 && trace.seconds <= 3))))
        return send(response, 400, { error: "trace: { paths: [up to 40 dotted paths of the bout's state as the fighter's side sees it: own, foe (each body, mind, pool), world], every: <each how many steps, 1 where none>, seconds: <after its kept row's time, up to 3; 1 where none> }, in a drill with no draws; its file holds the names that state holds, to find a path by" });
      // A worktree's code, played as /lapses plays one: a variant of the code drilled beside the main tree's, neither moved for the other.
      const { tree, refused } = treeAsked(body.tree, trace !== undefined);
      if (refused) return send(response, 400, { error: refused });
      const early = orderRefusal(facts(), [configuration], { kind: "fights", root: tree ?? ROOT });
      if (early) return send(response, 409, { error: early });
      const asked = { by: body.by, drill: kept.set, set: kept.set, fighter: fighterId(configuration), configuration, ...(body.draws ? { draws: body.draws, nudge } : {}),
        ...(trace ? { trace: { paths: trace.paths, every: trace.every ?? 1, seconds: trace.seconds ?? 1 } } : {}), ...(tree ? { tree } : {}), since: now() };
      drilling.push(asked);
      drill(() => drillMoments(asked));
      return send(response, 202, { now: drilling.map(({ configuration: _, ...one }) => one), then: `GET /moments/${kept.set}` });
    }
    if (request.method === "POST" && path === "/sizes") {
      // Read from the stored bouts alone, nothing played: answered at once.
      const body = await bodyOf(request), names = rowNames(new URL("..", import.meta.url)), ids = Array.isArray(body.fighters) ? body.fighters : [];
      const kept = ids.map((one) => typeof one === "string" ? Object.values(lapsesOf(one, true)).flatMap(({ bouts }) => bouts) : []);
      if (!ids.length || kept.some((bouts) => !bouts.length)) return send(response, 400, { error: "{ fighters, rows, where, any, within }: fighters by id, each with bouts that keep their lapses played on the main tree's code, whose newest are read" });
      const fault = sealed(ids.map((id) => everPlayed().get(id))) ?? sizeFaults(names, body);
      if (fault) return send(response, 400, { error: fault });
      return send(response, 200, Object.fromEntries(ids.map((id, k) => [id, sized(kept[k], names, body)])));
    }
    if (request.method === "POST" && (path === "/lapses" || path === "/strips")) {
      const body = await bodyOf(request), { fighters } = pool(facts());
      if (!named(body.by)) return send(response, 400, WHO);
      const asConfiguration = (one) => configurationIn(fighters, one);
      if (path === "/lapses") {
        const answer = started(askLapses(body));
        return send(response, answer.status, answer.body);
      }
      const drawn = (asked) => {
        const out = resolve(STRIPS, createHash("sha1").update(JSON.stringify([head(), asked])).digest("hex").slice(0, 12));
        drill(() => drawStrip(asked, out));
        return send(response, 202, { strip: relative(ROOT, resolve(out, "strip.png")), facts: relative(ROOT, resolve(out, "strip.json")) });
      };
      if (body.trial) {
        const { trial, along = 0, from, to, every = 0.25, scale } = body, { refused } = loneTrial(trial);
        const drawable = [along, from, to, every].every(Number.isFinite) && (scale === undefined || Number.isFinite(scale) && scale > 0);
        if (refused || !drawable) return send(response, 400, { error: `{ by, trial: { evaluation, protocol, subject, condition }, along, from, to, every, scale }: ${refused ?? "degrees, the seconds drawn, and px a metre where closer than a whole body"}` });
        return drawn({ trial, along, from, to, every, ...(scale === undefined ? {} : { scale }) });
      }
      const { gap, about = "both", from, to, every = 0.25, scale } = body, left = asConfiguration(body.left), right = asConfiguration(body.right);
      const lacking = fileRefusal([left, right].filter(Boolean));
      if (lacking) return send(response, 400, { error: lacking });
      if (!left || !right || ![gap, from, to, every].every(Number.isFinite) || scale !== undefined && !(Number.isFinite(scale) && scale > 0)) return send(response, 400, { error: "{ by, left, right, gap, about, from, to, every, scale }: two fighters, each a fighter of the record's id or a configuration, the bout's gap, m, the seconds drawn, and px a metre where closer than a whole body" });
      const asked = { left, right, gap, about, from, to, every, ...(scale === undefined ? {} : { scale }) };
      return drawn(asked);
    }
    if (first === "tasks" && id !== undefined && mends.has(id)) {
      if (request.method === "GET") return send(response, 200, mends.get(id).body);
      const body = await bodyOf(request);
      if (!named(body.by)) return send(response, 400, WHO);
      const answer = action === "play" ? mends.play(id) : action === "applied" ? mends.applied(id, body) : action === "drop" ? mends.drop(id, body) : { status: 404, body: { error: "of a fix: play, applied, drop" } };
      return send(response, answer.status, answer.body);
    }
    if (first === "tasks" && id !== undefined && study.has(id)) {
      if (request.method === "GET") return send(response, 200, study.get(id).body);
      const body = await bodyOf(request);
      if (!named(body.by)) return send(response, 400, WHO);
      const answer = ["propose", "withdraw", "play", "close"].includes(action) ? study[action](id, body) : { status: 404, body: { error: "of a study: propose, withdraw, play, close" } };
      return send(response, answer.status, answer.body);
    }
    if (first !== "tasks" || (id !== undefined && id !== task.id && !skills.has(id))) return send(response, 404, { error: "not found" });
    if (request.method === "GET" && ["regression", "rises", "entangled"].includes(action) && id && id !== task.id) {
      const got = skills[action](id);
      return send(response, got.status, got.body);
    }
    if (request.method === "GET" && action === "history" && id !== task.id) {
      if (!skills.has(id)) return send(response, 404, { error: `no task ${id}` });
      const seen = skills.seen(id);
      return send(response, 200, { ...seen, facts: summed(seen.facts) });
    }
    if (request.method === "GET" && action === "repeats" && id !== task.id) {
      const read = repeatsOf(store, id, Object.fromEntries(new URL(request.url, `http://localhost:${PORT}`).searchParams));
      return send(response, read.error ? 400 : 200, read);
    }
    if (request.method === "GET" && action === undefined && id !== undefined) {
      if (id === task.id) return send(response, 200, shown());
      const query = new URL(request.url, `http://localhost:${PORT}`).searchParams, first = skills.get(id);
      // Held while it is the hub's turn, up to `wait` seconds, and answered once its step, facts or next move.
      let got = first;
      for (const until = Date.now() + Math.min(Number(query.get("wait")) || 0, WAIT_MOST) * 1000; got.status === 200 && got.body.next.who === "hub" && Date.now() < until;) {
        await new Promise((done) => setTimeout(done, 2000));
        got = skills.get(id);
        if (got.status !== 200 || got.body.step !== first.body.step || got.body.facts.length !== first.body.facts.length || got.body.next.say !== first.body.next.say) break;
      }
      return send(response, got.status, got.status !== 200 || query.has("full") ? got.body : brief(got.body));
    }
    if (request.method !== "POST") return send(response, 404, { error: "not found" });
    const body = await bodyOf(request);
    if (!named(body.by)) return send(response, 400, WHO);
    if (id === undefined || id !== task.id) {
      const answer = id === undefined ? (body.workflow === "skill" ? skills.open(body) : body.workflow === "fix" ? mends.open(body) : body.workflow === "study" ? study.open(body) : { status: 400, body: { error: "the workflows opened by a POST are \"skill\", \"fix\" and \"study\"" } })
        : ["regression", "rises", "entangled"].includes(action) ? skills[action](id, body) : action === "take" ? skills.take(id, body.by) : action === "result" ? skills.result(id, body)
        : action === "verdict" ? skills.verdict(id, body) : action === "required" ? skills.required(id, body) : action === "met" ? skills.met(id, body) : action === "tune" ? skills.tune(id, body) : action === "run" ? skills.install(id, body) : action === "measure" ? skills.measure(id, body) : action === "probe" ? skills.probe(id, body) : action === "withdraw" ? skills.withdraw(id, body) : action === "probes" ? skills.probes(id, body) : action === "report" ? skills.report(id, body) : action === "stop" ? skills.stop(id, body.by) : action === "panel" ? skills.redraw(id, body) : action === "trade" ? skills.trade(id, body) : action === "with" ? skills.with(id, body) : action === "reopen" ? skills.end(id, body, "reopened") : action === "close" ? skills.end(id, body, "closed") : { status: 404, body: { error: "not found" } };
      return send(response, answer.status, answer.body);
    }
    if (action === "take") {
      if (task.holder) return send(response, 409, { error: `${task.holder.by} holds it` });
      if (task.step !== "propose") return send(response, 409, { error: `it is at ${task.step}, not yours to take` });
      task.holder = { by: body.by, since: now() };
      return send(response, 200, shown());
    }
    if (action === "result") {
      if (task.holder?.by !== body.by) return send(response, 409, { error: "take it first" });
      const given = body.data?.configuration, wrong = !given ? ["configuration"] : configurationFaults(given), named = body.data?.opponents;
      if (wrong.length) return send(response, 400, { error: `data.configuration needs ${wrong.join(", ")}` });
      const c = asRecorded(given), { fighters } = pool(facts());
      const early = orderRefusal(facts(), [c], { kind: "bouts", root: ROOT });
      if (early) return send(response, 409, { error: early });
      if (named !== undefined && !(Array.isArray(named) && named.length > 0 && named.every((id) => fighters.has(id))))
        return send(response, 400, { error: "data.opponents, where given: the ids of fighters of the pool (GET /ratings) it plays in place of the frontier's panel" });
      const lacking = fileRefusal([c, ...(named ?? []).map((id) => fighters.get(id))]);
      if (lacking) return send(response, 400, { error: lacking });
      Object.assign(task, { step: "play", holder: { by: "hub", since: now() },
        proposal: { configuration: { ...c, mind: namedMind(c.mind) }, by: body.by, commit: String(body.commit ?? ""), ...named ? { opponents: named } : {} } });
      run(play);
      return send(response, 200, shown());
    }
    send(response, 404, { error: "not found" });
  } catch (error) { send(response, error instanceof Unfocused ? 409 : 500, { error: String(error.message ?? error) }); }
}).on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `a hub is already running at http://localhost:${PORT}` : error.message);
  process.exit(1);
}).listen(PORT, () => {
  console.log(`the hub: http://localhost:${PORT}`);
  // A fix's set lost with the hub that was playing it is played on by this one.
  for (const { id, step } of mends.list()) if (step === "play") mends.play(id);
});

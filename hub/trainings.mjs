/**
 * **The trainings the hub runs** (`Trainings`, `POST /trainings`): a network trained by `research/run-train.py` on an
 * environment's file, on the commit it was asked at, in a checkout of its own, so the main one moves meanwhile and the
 * training does not.
 *
 * A training is played in **turns** of about half an hour (`TURN_MINUTES`), each a job of its own on the hub's queue, so what
 * else was asked is played between two of them. A turn goes on from the last one's model, on bouts and noise of its own
 * (`seedOf`): on one seed, each would play the same again. One stopped, or cut short with
 * its hub, loses what it played since that model was last kept, and goes on when asked (`goOn`, `resume`): started, the hub
 * trains nothing.
 *
 * Every `keep` decisions the trainer keeps its policy, and the turn then plays it with no noise on starts kept out of the
 * training, the same ones each time, by the script the environment names as its `reader`:
 * `<reader> <environment> --policy <file | nought> --starts <n> --out <file>`, which writes `{ starts, bouts, ... }`, the first
 * starts the same whatever `n`. What the learner began as, every answer nought, is read before the first decision with
 * `--twin`, beside the preset untouched: the two play alike, or the environment is wrong.
 * The best of several readings is partly luck, so one may be read again on more starts (`more`): the first are those it was
 * read on, and the rest are new to it.
 *
 * What it keeps is under `.cache/trainings/<id>/`: `training.json` (what was asked, its commit, its state), `tree` (the
 * checkout), `run` (the trainer's models, policies and `train.log`) and `readings/` (a file a policy read).
 */
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { defaultLanes } from "../scripts/lanes.mjs";
import { repository } from "./code.mjs";

/** How long a turn trains, minutes: the trainer ends with the chunk these are spent in. */
const TURN_MINUTES = 30;
/** The most a turn may take with its readings, hours, past which the hub ends it. */
const TURN_HOURS = 3;
/** How many decisions a training keeps its policy after, unless asked, and how many starts each is read on. */
const KEEP = 500_000, STARTS = 100;
/** The environments a worker plays. */
const EACH = 4;
/** More turns than a training has, so that no two seeds share one. */
const MOST_TURNS = 1000;
/** The trainer's settings a call may give, each a number. */
const SETTINGS = Object.freeze(["gamma", "gae-lambda", "lr", "log-std", "rollout", "hidden", "batch"]);
/** An environment's file, and the script that reads its policies, both on the commit trained. */
const ENVIRONMENT = /^research\/minds\/environments\/[\w-]+\.json$/, READER = /^research\/[\w/-]+\.mjs$/;
/** The trainer's Python, from the main checkout. */
const PYTHON = process.platform === "win32" ? ".tools/ai-lab-venv/Scripts/python.exe" : ".tools/ai-lab-venv/bin/python";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const whole = (value) => Number.isSafeInteger(value) && value > 0;

export class Trainings {
  /** `root` is the main checkout, `runs` the hub's logged runs (`LoggedRuns`), and `now()` the time as the record writes it. */
  constructor({ root, runs, now }) {
    this.root = resolve(root);
    this.runs = runs;
    this.now = now;
    this.repo = repository(this.root, []);
    this.folder = join(this.root, ".cache/trainings");
    /** The trainings with a turn asked for or playing on this hub, each its log once it plays. */
    this.turns = new Map();
  }

  file(id, ...path) { return join(this.folder, id, ...path); }

  /** Every training kept, by its id, the first asked first. */
  ids() {
    if (!existsSync(this.folder)) return [];
    return readdirSync(this.folder).filter((id) => existsSync(this.file(id, "training.json")))
      .sort((a, b) => readJson(this.file(a, "training.json")).since < readJson(this.file(b, "training.json")).since ? -1 : 1);
  }

  read(id) { return readJson(this.file(id, "training.json")); }

  /** `change` written into the training `id`: whole or not at all, as a hub stopped while writing would leave half. */
  write(id, change) {
    const file = this.file(id, "training.json"), next = { ...existsSync(file) ? this.read(id) : {}, ...change };
    writeFileSync(`${file}.new`, JSON.stringify(next, null, 2));
    renameSync(`${file}.new`, file);
    return next;
  }

  /** The lines of its trainer's log, a chunk each. */
  chunks(id) {
    const file = this.file(id, "run/train.log");
    return existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
  }

  /** The decisions its model has made. */
  made(id) { return this.chunks(id).at(-1)?.decisions ?? 0; }

  /** What each policy read came to, without its bouts, in the order of their decisions. */
  readings(id) {
    const folder = this.file(id, "readings");
    if (!existsSync(folder)) return [];
    return readdirSync(folder).filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b))
      .map((name) => { const { bouts: _, policy: __, ...read } = readJson(join(folder, name)); return { decisions: parseInt(name), ...read }; });
  }

  /** The training `id` as the hub answers it, with the last `lines` of its log. */
  shown(id, lines = 1) {
    const kept = this.read(id), turn = this.turns.get(id);
    return { ...kept, state: turn ? turn.log ? "playing" : "waiting" : kept.state, made: this.made(id), tree: relative(this.root, this.file(id, "tree")).replaceAll("\\", "/"),
      ...turn?.log ? { log: relative(this.root, turn.log.file).replaceAll("\\", "/") } : {}, readings: this.readings(id), chunks: this.chunks(id).slice(-lines) };
  }

  /** Answers a call to train, `asked` its body: a new training, or, given its `id`, one gone on with, to more `decisions` where given. */
  open(asked) {
    if (asked.id !== undefined) return this.goOn(asked);
    const { by, environment, seed = 1, decisions, keep = KEEP, starts = STARTS, trainer = {} } = asked;
    const settings = trainer && typeof trainer === "object" && !Array.isArray(trainer) && Object.entries(trainer).every(([name, value]) => SETTINGS.includes(name) && Number.isFinite(value));
    if (typeof environment !== "string" || !ENVIRONMENT.test(environment) || ![seed, decisions, keep, starts].every(whole) || !settings) {
      return { status: 400, body: { error: "{ by, environment, seed, decisions, keep, starts, trainer }: environment a file of research/minds/environments/; decisions to train in all, "
        + `keep how many between the policies read (${KEEP}), starts how many bouts each is read on (${STARTS}); trainer any of ${SETTINGS.join(", ")}; or { by, id, decisions } to go on with one` } };
    }
    const commit = this.repo.head();
    let reader;
    try { ({ reader } = JSON.parse(this.repo.git(["show", `${commit}:${environment}`]))); } catch { return { status: 400, body: { error: `${environment} is not committed on main: a training plays main's commit` } }; }
    if (!READER.test(reader)) return { status: 400, body: { error: `${environment} names no \`reader\`, the script of research/ that plays a policy kept` } };
    if (!existsSync(join(this.root, PYTHON))) return { status: 409, body: { error: `the trainer's Python is not at ${PYTHON}` } };
    const since = this.now(), id = createHash("sha1").update(JSON.stringify([asked, since])).digest("hex").slice(0, 10);
    mkdirSync(this.file(id, "readings"), { recursive: true });
    mkdirSync(this.file(id, "run"), { recursive: true });
    this.repo.git(["worktree", "add", "--detach", this.file(id, "tree"), commit]);
    this.write(id, { id, by, since, commit, environment, reader, seed, decisions, keep, starts, trainer, turns: 0, state: "asked" });
    this.turn(id);
    return { status: 202, body: { training: this.shown(id), then: `GET /trainings/${id}` } };
  }

  /** The seed of the first environment of `seed`'s turn `turn`, `playing` environments a turn: each has one no other turn has, nor another seed's. */
  seedOf(seed, turn, playing) { return (seed * MOST_TURNS + turn) * playing; }

  /** Whether `more` names policies the training `id` has kept, nought among them, each with more starts than it was read on. */
  mayRead(id, more) {
    return more && typeof more === "object" && !Array.isArray(more) && Object.entries(more).every(([made, starts]) =>
      whole(starts) && this.kept(id).includes(Number(made)) && starts > this.startsRead(id, made));
  }

  goOn({ id, decisions, more = {} }) {
    if (!this.ids().includes(id)) return { status: 404, body: { error: `no training ${id}` } };
    if (decisions !== undefined && !whole(decisions)) return { status: 400, body: { error: "decisions: how many it trains in all, a whole number" } };
    if (this.turns.has(id)) return { status: 409, body: { error: `${id} is under way` } };
    if (!this.mayRead(id, more)) return { status: 400, body: { error: `more: { decisions: starts }, a policy ${id} kept (${this.kept(id).join(", ")}) to read on more starts than it was` } };
    const { decisions: asked, more: before } = this.read(id), wanted = decisions ?? asked, reading = { ...before, ...more };
    if (this.made(id) >= wanted && this.unread(id, reading).length === 0) return { status: 409, body: { error: `${id} has made its ${wanted} decisions: name more` } };
    this.write(id, { decisions: wanted, more: reading, state: "asked", failed: undefined });
    this.turn(id);
    return { status: 202, body: { training: this.shown(id), then: `GET /trainings/${id}` } };
  }

  /** Stops the training `id`: nothing more of it is played until it is gone on with. */
  stop(id, by) {
    if (!this.ids().includes(id)) return { status: 404, body: { error: `no training ${id}` } };
    const turn = this.turns.get(id);
    this.write(id, { state: "stopped" });
    this.turns.delete(id);
    turn?.log?.stop(`stopped by ${by}`);
    return { status: 200, body: this.shown(id) };
  }

  /** Goes on with each training a hub's end cut short, and names them. */
  resume() {
    const cut = this.ids().filter((id) => this.read(id).state === "asked" && !this.turns.has(id));
    for (const id of cut) this.turn(id);
    return cut;
  }

  /** The policies kept, by their decisions: what the learner began as, at 0, and each the trainer kept. */
  kept(id) {
    return [0, ...readdirSync(this.file(id, "run")).map((name) => /^policy-(\d+)\.json$/.exec(name)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b)];
  }

  /** How many starts the policy of `made` decisions was read on, 0 where it was not. */
  startsRead(id, made) {
    const file = this.file(id, "readings", `${made}.json`);
    return existsSync(file) ? readJson(file).starts : 0;
  }

  /** How many starts the policy of `made` decisions is to be read on, `more` naming those asked for again. */
  startsOf(id, made, more = this.read(id).more) { return more?.[made] ?? this.read(id).starts; }

  /** The policies kept and not yet read on the starts wanted of each, by their decisions. */
  unread(id, more = this.read(id).more) { return this.kept(id).filter((made) => this.startsRead(id, made) < this.startsOf(id, made, more)); }

  /** Asks for the next turn of the training `id`. */
  turn(id) {
    const turn = { log: null };
    this.turns.set(id, turn);
    this.runs.start("trainings", { id }, TURN_HOURS, async (log) => {
      if (this.turns.get(id) !== turn) { log.say("not played: the training was stopped"); return; }
      turn.log = log;
      let failed = null, over = false;
      try { failed = await this.played(id, log); over = this.made(id) >= this.read(id).decisions; } catch (error) { failed = String(error.message ?? error); }
      // One stopped meanwhile said so itself, and may be under way again already.
      if (this.turns.get(id) !== turn) return;
      this.turns.delete(id);
      if (failed) this.write(id, { state: "failed", failed: `${failed}: see ${relative(this.root, log.file).replaceAll("\\", "/")}` });
      else if (over) this.write(id, { state: "done" });
      else this.turn(id);
    });
  }

  /** One turn: each policy kept and unread is read, what the learner began as the first of them, the network trained, and what that kept read. It gives what failed, or null. */
  async played(id, log) {
    const { environment, seed, decisions, keep, trainer, turns = 0 } = this.read(id);
    const failed = await this.readAll(id, log);
    if (failed) return failed;
    const left = decisions - this.made(id);
    if (left > 0) {
      const workers = defaultLanes();
      this.write(id, { turns: turns + 1 });
      // The workers and the learner take turns, so the trainer's own threads run on the lanes its workers leave idle.
      writeFileSync(this.file(id, "config.json"), JSON.stringify({ environment, workers, each: EACH, seed: this.seedOf(seed, turns, workers * EACH) }));
      const run = this.file(id, "run"), flags = Object.entries(trainer).flatMap(([name, value]) => [`--${name}`, String(value)]);
      const args = ["research/run-train.py", "--config", this.file(id, "config.json"), "--output", run, "--steps", String(left), "--minutes", String(TURN_MINUTES),
        "--keep", String(keep), "--keywords", "score,margin,seconds", "--profile", ...existsSync(join(run, "model.zip")) ? ["--resume"] : [], ...flags];
      log.say(`${id}: ${environment}, ${this.made(id)} of ${decisions} decisions made\npython ${args.join(" ")}\n`);
      const exit = await log.follow(() => spawn(join(this.root, PYTHON), args, { cwd: this.file(id, "tree"), stdio: ["ignore", "pipe", "pipe"], env: this.environment(), windowsHide: true }), `python ${args.join(" ")}`);
      if (exit !== 0) return "the trainer stopped";
    }
    return this.readAll(id, log);
  }

  /** Reads each policy unread. It gives what failed, or null. */
  async readAll(id, log) {
    for (const made of this.unread(id)) if (!await this.readPolicy(id, log, made)) return `the policy of ${made} decisions was not read`;
    return null;
  }

  /** Whether the policy of `made` decisions was read, into its file. */
  async readPolicy(id, log, made) {
    const { environment, reader } = this.read(id), starts = this.startsOf(id, made), policy = made === 0 ? "nought" : this.file(id, "run", `policy-${made}.json`);
    const out = this.file(id, "readings", `${made}.json`);
    const args = [reader, environment, "--policy", policy, "--starts", String(starts), "--out", `${out}.new`, ...made === 0 ? ["--twin"] : []];
    if (await log.play(args, this.file(id, "tree")) !== 0) return false;
    renameSync(`${out}.new`, out);
    return true;
  }

  /** The hub's environment, without its build's identity: a training's checkout works out its own. */
  environment() {
    const { AUTO_RPG_BUILD_IDENTITY: _, ...rest } = process.env;
    return rest;
  }
}

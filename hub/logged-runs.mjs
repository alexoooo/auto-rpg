/**
 * **The runs a route of the hub's starts and logs** (`LoggedRuns`). Each plays scripts of the
 * repository's that an agent's shell is refused, for whoever asks. A run is one job on the hub's
 * queue, so nothing else of the hub's plays beside it; or, one that plays no bout and times
 * nothing (a fit), started beside the queue, so the threads it leaves play the queue's bouts. What its scripts print goes to a log under
 * `.tmp/<kind>/`, and the hub ends it once its hours are spent. Nothing of it is written to the
 * hub's record: its log is its answer.
 */
import { createHash } from "node:crypto";
import { createWriteStream, mkdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { repository } from "./code.mjs";

/** A checkout of the hub's repository that a run plays in: the main one, or a worktree of it. */
export class Checkout {
  /** `path` is where it is, and `root` the main checkout. */
  constructor(root, path) {
    /** The main checkout, as Git has it. */
    this.main = repository(root, []);
    /** Where it is. */
    this.path = path;
    /** What a log and an answer call it: its path from the main checkout, `.` for that one. */
    this.name = relative(root, path).replaceAll("\\", "/") || ".";
    /** It, as Git has it. */
    this.repo = repository(path, []);
  }

  /** The commit it stands on, shortened. */
  commit() {
    return this.repo.head().slice(0, 9);
  }

  /**
   * Why a run does not play it, or null. The main one: a file changed and not committed, which a
   * run would play (`dirty`; not only those a measure reads, `uncommitted`: a checkout reads none,
   * as it is given no scripts, and so would find none). A worktree: the rule every tree the hub
   * plays is held to (`treeRefusal`).
   */
  refusal() {
    if (this.name !== ".") return this.main.treeRefusal(this.path);
    const dirty = this.repo.dirty();
    return dirty.length > 0 ? `${dirty.join(", ")} changed and not committed in the main checkout` : null;
  }
}

/** The log of one run: what the hub says of it, and what each script it plays prints. */
export class RunLog {
  /** `file` is where it is written, `node` starts a script, and `hours` is the run's budget. */
  constructor({ file, node, hours }) {
    mkdirSync(dirname(file), { recursive: true });
    /** Where it is written. */
    this.file = file;
    this.node = node;
    this.hours = hours;
    /** The time, in ms, past which the hub ends the run. */
    this.until = Date.now() + hours * 3600e3;
    this.stream = createWriteStream(file);
  }

  /** Writes `line` to the log. */
  say(line) {
    this.stream.write(`${line}\n`);
  }

  /**
   * Plays the Node script `args` name in `cwd` to its end, what it prints into the log.
   * It gives the script's exit code, or null where the hub ended it for its hours.
   */
  async play(args, cwd) {
    const left = this.until - Date.now();
    if (left <= 0) return null;
    const child = this.node(args, cwd);
    child.stdout.pipe(this.stream, { end: false });
    child.stderr.pipe(this.stream, { end: false });
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      this.say(`\nended by the hub: past its ${this.hours} h`);
      child.kill();
    }, left);
    const exit = await new Promise((done) => child.on("close", done));
    clearTimeout(timer);
    this.say(`\nexit ${exit}`);
    if (exit !== 0) console.error(`a run stopped (exit ${exit}): node ${args.join(" ")}, see ${this.file}`);
    return late ? null : exit;
  }

  /** Once everything said so far is in the file. */
  written() {
    return new Promise((done) => this.stream.write("", done));
  }

  /** Ends the log, once everything said is written. */
  close() {
    return new Promise((done) => this.stream.end(done));
  }
}

/** The runs the hub's routes start, one at a time on the hub's queue. */
export class LoggedRuns {
  /**
   * `root` is the main checkout. `node(args, cwd)` starts a Node script as a child process.
   * `queue(job, what, fix)` puts a job on the hub's queue, `what` the route that asked it, for the fix `fix` where it is one's check. `now()` is the time as the record writes it.
   */
  constructor({ root, node, queue, now }) {
    this.root = resolve(root);
    this.node = node;
    this.queue = queue;
    this.now = now;
    /** The main checkout, as Git has it. */
    this.repo = repository(this.root, []);
    /** The runs playing now, each as `{ kind, asked }`: added as its job begins, gone as it ends. */
    this.playing = new Set();
  }

  /** The run of `kind` playing now, as it was asked, or null with none. */
  running(kind) {
    return [...this.playing].find((one) => one.kind === kind)?.asked ?? null;
  }

  /** Every checkout a run may play in: the main one, then each worktree of it. */
  checkouts() {
    return [this.root, ...this.repo.worktrees()].map((path) => new Checkout(this.root, path));
  }

  /**
   * The checkout that `named` names, a path from the main checkout: that one (`.`) or a worktree
   * of it. Null where it names neither.
   */
  checkout(named) {
    const path = typeof named === "string" ? resolve(this.root, named) : null;
    return this.checkouts().find((one) => one.path === path) ?? null;
  }

  /**
   * Queues a run of `kind` as `asked`, ended once `hours` are spent, or where `beside` starts it
   * at once beside the queue; `fix`, the fix it is the check of, where it is one's. `work(log)` is what it does, given its log (`RunLog`). The answer is
   * what was asked, with when (`since`) and where its log is (`log`, from the main checkout).
   */
  start(kind, asked, hours, work, { beside = false, fix } = {}) {
    const since = this.now();
    const name = createHash("sha1").update(JSON.stringify([kind, asked, since])).digest("hex").slice(0, 12);
    const queued = { ...asked, since, log: `.tmp/${kind}/${name}.log` };
    if (beside) this.run(kind, queued, hours, work).catch((error) => console.error(`a ${kind} run stopped: ${error.stack ?? error}`));
    else this.queue(() => this.run(kind, queued, hours, work), kind, fix);
    return queued;
  }

  /** Does the `work` of a run, among those playing now while it lasts. */
  async run(kind, asked, hours, work) {
    const playing = { kind, asked };
    this.playing.add(playing);
    const log = new RunLog({ file: resolve(this.root, asked.log), node: this.node, hours });
    try {
      await work(log);
    } catch (error) {
      log.say(`\nstopped: ${error.message ?? error}`);
      throw error;
    } finally {
      await log.close();
      this.playing.delete(playing);
    }
  }
}

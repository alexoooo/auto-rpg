/**
 * **The hub's studies** (`POST /tasks { workflow: "study" }`): opened, given hypotheses, played and shown.
 *
 * `go` is the loop: ask the workflow for its next step, carry it out, record what came of it, and ask
 * again, until it waits for hypotheses or is done. What a study decides is `study.ts`; what a set plays
 * is its contest's. A study a restarted hub was playing goes on when asked (`play`, `resume`).
 */
import { canonicalText, type StudyEvent } from "../src/app/hub/facts.ts";
import type { Contest, Goal, Hypothesis, Play, Settings, Step, StudyFact, Workflow } from "./model.ts";
import { closing, difference, MOST, study, unused, type Open, type StudyState } from "./study.ts";

/** What the hub gives its studies. */
interface Host {
  readonly contests: Readonly<Record<string, Contest>>;
  /** Every fact of the hub's record, those of its studies among them. */
  facts(): readonly { readonly type: string }[];
  record(event: StudyEvent): void;
  now(): string;
}

/** What a route answers. */
interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/** The body of a request: whatever was sent. */
type Asked = Readonly<Record<string, unknown>>;

/** A request that cannot be taken, and why. */
class Refused extends Error {
  readonly status: number;
  constructor(status: number, why: string) {
    super(why);
    this.status = status;
  }
}

const isRecord = (value: unknown): value is Asked => typeof value === "object" && value !== null && !Array.isArray(value);

/** The text `asked` has as `key`; `what` says what it should be. */
function text(asked: Asked, key: string, what: string): string {
  const value = asked[key];
  if (typeof value !== "string" || value.trim() === "") throw new Refused(400, `${key}: ${what}`);
  return value;
}

/** The number `asked` has as `key`, above zero. */
function above(asked: Asked, key: string, what: string): number {
  const value = asked[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) throw new Refused(400, `${key}: ${what}, a number above zero`);
  return value;
}

/** The settings `asked` has as `key`. */
function settings(asked: Asked, key: string, what: string): Settings {
  const value = asked[key];
  if (!isRecord(value) || Object.keys(value).length === 0) throw new Refused(400, `${key}: ${what}`);
  return value as Settings;
}

/** Refuses what `asked` holds beside `known`, so that nothing misspelt is passed over. */
function only(asked: Asked, known: readonly string[]): void {
  const strange = Object.keys(asked).filter((key) => !known.includes(key));
  if (strange.length > 0) throw new Refused(400, `${strange.join(", ")}: not among ${known.join(", ")}`);
}

/** Every figure's mean over `plays`. */
const means = (plays: readonly Play[]) => Object.fromEntries(Object.keys(plays[0]?.figures ?? {}).map((figure) =>
  [figure, +(plays.reduce((sum, play) => sum + play.figures[figure]!, 0) / plays.length).toFixed(3)]));

/** The studies of the hub `host`. */
export function studies({ contests, facts, record, now }: Host) {
  /** The studies whose set is asked and not ended. */
  const playing = new Set<string>();
  /** Why a study's last set was not played, by its id. */
  const stopped = new Map<string, string>();

  const events = () => facts().filter((event): event is StudyEvent => event.type === "study");
  const ids = () => events().filter(({ fact }) => fact.type === "opened").map((event) => event.study);
  const goalOf = (id: string): Goal => events().map(({ study: of, fact }) => of === id && fact.type === "opened" ? fact.goal : null)
    .find((goal) => goal !== null)!;

  /** Study `id` as its facts have it: what it is after, by what workflow, and where it stands. */
  function open(id: string): { goal: Goal; contest: Contest; flow: Workflow<StudyState, StudyFact>; state: StudyState } {
    const goal = goalOf(id);
    const contest = contests[goal.contest]!;
    const flow = study((fighter, change) => contest.changed(fighter, change));
    const state = events().filter((event) => event.study === id).reduce((at, { fact }) => flow.after(at, fact), flow.start);
    return { goal, contest, flow, state };
  }

  const tell = (id: string, by: string, fact: StudyFact) => record({ type: "study", at: now(), by, study: id, fact });

  /** Carry study `id` on until it waits for someone, is done, or a set of its is not played. */
  async function go(id: string): Promise<void> {
    if (playing.has(id)) return;
    playing.add(id);
    stopped.delete(id);
    try {
      for (;;) {
        const { contest, flow, state } = open(id);
        const step = flow.next(state);
        if (step.kind === "record") {
          for (const fact of step.facts) tell(id, "hub", fact);
          continue;
        }
        if (step.kind !== "play") return;
        const came = await contest.play(step.set, id);
        if ("stopped" in came) {
          stopped.set(id, came.stopped);
          return;
        }
        tell(id, "hub", { type: "played", ...came });
      }
    } catch (error) {
      stopped.set(id, error instanceof Error ? error.message : String(error));
    } finally {
      playing.delete(id);
    }
  }

  /** Whose turn study `id` is, what is to be done, and the call that does it. */
  function turn(id: string, step: Step<StudyFact>, state: StudyState) {
    const call = (action: string) => `POST /tasks/${id}/${action}`;
    if (step.kind === "done") {
      const won = state.closed.filter(({ outcome }) => outcome === "confirmed").length;
      const landing = won > 0 ? `; its ${won} confirmed changes are not in the game until they are committed as its defaults` : "";
      return { who: null, say: `over: ${step.why}${landing}` };
    }
    if (step.kind === "ask") {
      const one = "{ claim, evidence, change, mechanism: { figure, change }, gain }";
      return { who: "you", say: step.what, call: `${call("propose")} { by, hypotheses: [${one}] }` };
    }
    if (playing.has(id)) {
      return { who: "hub", say: step.kind === "play" ? `the hub plays ${step.set.starts.length} starts: ${step.why}` : "the hub decides" };
    }
    const why = stopped.get(id) ?? "the hub was started since it was asked";
    return { who: "you", say: `its set is not playing: ${why}. Have it go on`, call: `${call("play")} { by }` };
  }

  /** What `one` has read so far. */
  function reading({ hypothesis, picked, sets }: Open, goal: Goal) {
    const { id, by, claim, mechanism, gain } = hypothesis;
    const told = (figure: string) => sets.length > 0 ? difference(sets, id, figure) : null;
    return { id, by, claim, step: picked ? "confirming" : "screening", said: { gain, mechanism },
      gain: told(goal.figure), mechanism: told(mechanism.figure) };
  }

  /** Study `id` as a list has it. */
  function brief(id: string) {
    const { goal, flow, state } = open(id);
    const { question, contest, figure, better, worth, guards, target } = goal;
    const step = flow.next(state);
    return {
      id, workflow: "study", holder: null, step: step.kind, question, contest, figure, better, worth, guards, target,
      hours: { spent: +state.hours.toFixed(2), of: goal.hours }, starts: state.sets.flat().length,
      // The best fighter's own means, null while he is not yet played as he is now.
      best: state.look && means(state.look), next: turn(id, step, state), open: state.open.map((one) => reading(one, goal)),
      closed: state.closed.map(({ hypothesis: { id: of, by, claim, mechanism, gain: said }, outcome, why, gain, mechanism: did }) =>
        ({ id: of, by, claim, outcome, why, said: { gain: said, mechanism }, gain, mechanism: did })),
    };
  }

  /** Every hypothesis closed on contest `name`, whichever study it was of: what whoever proposes is to read first. */
  const tried = (name: string) => ids().filter((id) => goalOf(id).contest === name).flatMap((id) =>
    open(id).state.closed.map(({ hypothesis: { claim, change }, outcome, why }) => ({ study: id, claim, change, outcome, why })));

  const shown = (id: string, status = 200): Answer => {
    const { goal, contest, state } = open(id);
    return { status, body: { ...brief(id), figures: contest.figures, fighter: state.best, tried: tried(goal.contest),
      sets: events().flatMap(({ study: of, at, fact }) => of === id && fact.type === "played"
        ? [{ at, log: fact.log, commit: fact.commit, hours: +fact.hours.toFixed(2), starts: fact.plays.length }] : []) } };
  };

  /** `work`'s answer, or why it was refused. */
  const answered = (work: () => Answer): Answer => {
    try {
      return work();
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      return { status: error.status, body: { error: error.message } };
    }
  };

  /** The hypothesis `asked` is, as `by` proposes it, the `count`th of study `id`. */
  function hypothesisOf(id: string, by: string, asked: unknown, count: number): Hypothesis {
    const { goal, contest } = open(id);
    if (!isRecord(asked)) throw new Refused(400, "hypotheses: a list, each { claim, evidence, change, mechanism, gain }");
    only(asked, ["claim", "evidence", "change", "mechanism", "gain", "revisits"]);
    const { mechanism } = asked;
    if (!isRecord(mechanism)) throw new Refused(400, "mechanism: { figure, change }, what the change does directly");
    only(mechanism, ["figure", "change"]);
    const figure = text(mechanism, "figure", "the figure its change moves directly");
    if (!Object.hasOwn(contest.figures, figure) || figure === goal.figure) {
      const others = Object.keys(contest.figures).filter((one) => one !== goal.figure);
      throw new Refused(400, `mechanism.figure: one of ${others.join(", ")}: what the change does, not the gain it is to bring`);
    }
    if (typeof mechanism.change !== "number" || !Number.isFinite(mechanism.change) || mechanism.change === 0) {
      throw new Refused(400, `mechanism.change: how far ${figure} is to move, below zero for down`);
    }
    const gain = above(asked, "gain", `how much better ${goal.figure} is to get`);
    if (gain < goal.worth) throw new Refused(400, `gain: ${gain} is under the ${goal.worth} this study finds worth having`);
    const change = settings(asked, "change", "the settings that test it, laid over the best fighter");
    const revisits = asked.revisits === undefined ? null : text(asked, "revisits", "what is different now");
    const before = tried(goal.contest).find((one) => canonicalText(one.change) === canonicalText(change));
    if (before && revisits === null) {
      const was = `closed as ${before.outcome} in ${before.study}: ${before.why}`;
      throw new Refused(409, `this change was ${was}. Give revisits: what is different now`);
    }
    const claim = text(asked, "claim", "the idea in a sentence");
    const evidence = text(asked, "evidence", "what was read that suggests it");
    return { id: `h${count}`, by, claim, evidence, change, mechanism: { figure, change: mechanism.change }, gain, revisits };
  }

  return {
    has: (id: string) => ids().includes(id),
    /** Every study, the newest first. */
    list: () => ids().reverse().map(brief),
    get: (id: string) => shown(id),

    /** Open a study, and have its fighter played as he is. */
    open: (asked: Asked): Answer => answered(() => {
      only(asked, ["workflow", "by", "question", "contest", "figure", "worth", "guards", "fighter", "target", "hours"]);
      const name = text(asked, "contest", `one of ${Object.keys(contests).join(", ")}`);
      if (!Object.hasOwn(contests, name)) throw new Refused(400, `contest: one of ${Object.keys(contests).join(", ")}`);
      const contest = contests[name]!;
      /** Which way `figure` is better, as the contest has it. */
      const better = (figure: string) => {
        const way = Object.hasOwn(contest.figures, figure) ? contest.figures[figure]!.better : null;
        if (way === null) {
          const judged = Object.keys(contest.figures).filter((one) => contest.figures[one]!.better !== null);
          throw new Refused(400, `${figure}: a study is judged on ${judged.join(", ")}`);
        }
        return way;
      };
      const before = ids().filter((id) => goalOf(id).contest === name);
      const still = before.find((id) => open(id).state.ended === null);
      if (still) throw new Refused(409, `${still} is open on ${name}: propose to it, or close it first`);
      const figure = text(asked, "figure", "the one figure that decides");
      const guards = asked.guards === undefined ? {} : settings(asked, "guards", "{ figure: how much worse is let pass }");
      const allowed = Object.entries(guards).map(([one, allow]) => {
        if (typeof allow !== "number" || !(allow >= 0)) throw new Refused(400, `guards.${one}: how much worse is let pass, zero or more`);
        return [one, { better: better(one), allow }] as const;
      });
      const target = asked.target ?? null;
      if (target !== null && (typeof target !== "number" || !Number.isFinite(target))) throw new Refused(400, "target: a number, or none");
      const over = asked.fighter === undefined ? null : settings(asked, "fighter", "the settings laid over the game's own fighter");
      const fault = over && contest.fault(contest.fighter, { fighter: over });
      if (fault) throw new Refused(400, fault);
      const goal: Goal = {
        question: text(asked, "question", "what is to be improved, in a sentence"), contest: name, figure, better: better(figure),
        worth: above(asked, "worth", "the smallest gain worth finding"), guards: Object.fromEntries(allowed),
        fighter: over ? contest.changed(contest.fighter, over) : contest.fighter, target,
        hours: above(asked, "hours", "the machine hours it may spend"),
        from: Math.max(contest.from, ...before.map((id) => unused(goalOf(id), open(id).state.sets))),
      };
      const id = `study-${Date.parse(now()).toString(36)}`;
      tell(id, text(asked, "by", "who you are"), { type: "opened", goal });
      void go(id);
      return shown(id, 201);
    }),

    /** Take `hypotheses` into study `id`, all of them or none. */
    propose: (id: string, asked: Asked): Answer => answered(() => {
      only(asked, ["by", "hypotheses"]);
      const { contest, state } = open(id);
      if (state.ended !== null) throw new Refused(409, `it is over: ${state.ended.why}`);
      if (!Array.isArray(asked.hypotheses) || asked.hypotheses.length === 0) throw new Refused(400, "hypotheses: a list of one or more");
      const by = text(asked, "by", "who you are");
      const count = state.open.length + state.closed.length;
      const made = asked.hypotheses.map((one: unknown, k) => hypothesisOf(id, by, one, count + k + 1));
      const all = [...state.open.map(({ hypothesis }) => hypothesis), ...made];
      if (all.length > MOST) throw new Refused(409, `${all.length} would be open at once, and ${MOST} is the most`);
      const fault = contest.fault(state.best, Object.fromEntries(all.map((one) => [one.id, one.change])));
      if (fault) throw new Refused(400, fault);
      for (const hypothesis of made) tell(id, by, { type: "proposed", hypothesis });
      void go(id);
      return shown(id, 201);
    }),

    /** Take one hypothesis of study `id` out as unresolved. */
    withdraw: (id: string, asked: Asked): Answer => answered(() => {
      only(asked, ["by", "hypothesis", "why"]);
      const { goal, state } = open(id);
      const one = state.open.find(({ hypothesis }) => hypothesis.id === asked.hypothesis);
      if (!one) {
        const there = state.open.map(({ hypothesis }) => hypothesis.id).join(", ");
        throw new Refused(400, `hypothesis: one that is open: ${there || "none is"}`);
      }
      const why = `withdrawn: ${text(asked, "why", "why it is taken out, in a sentence")}`;
      tell(id, text(asked, "by", "who you are"), closing(state, goal, one, "unresolved", why));
      void go(id);
      return shown(id);
    }),

    /** Have study `id` go on, where its set stopped. */
    play: (id: string): Answer => answered(() => {
      if (playing.has(id)) throw new Refused(409, "its set is asked and not ended");
      void go(id);
      return shown(id);
    }),

    /** End study `id`: what is open is closed as unresolved. A set still playing is recorded, and decides nothing. */
    close: (id: string, asked: Asked): Answer => answered(() => {
      only(asked, ["by", "why"]);
      const { goal, state } = open(id);
      if (state.ended !== null) throw new Refused(409, `it is over: ${state.ended.why}`);
      const by = text(asked, "by", "who you are");
      const why = text(asked, "why", "why it ends, in a sentence");
      for (const one of state.open) tell(id, by, closing(state, goal, one, "unresolved", "the study was closed first"));
      tell(id, by, { type: "ended", met: false, why });
      return shown(id);
    }),

    /** Have every study that a restart stopped go on; their ids. */
    resume(): string[] {
      const still = ids().filter((id) => open(id).state.ended === null && !playing.has(id));
      for (const id of still) void go(id);
      return still;
    },
  };
}

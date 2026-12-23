import { measuredOn, techniqueSkill } from "../../../skills/framework/profile/lookup.ts";
import { type Expected, type ProfileReading } from "../../../skills/framework/profile/reading.ts";
import { notPriced, staler, type Source } from "../../../skills/framework/profile/source.ts";
import { remembered } from "../../../core/remembered.ts";
import { legsReadiness } from "../../../skills/locomotion/shared/locomotion.ts";
import { measuredCarriage } from "../../../skills/locomotion/shared/measured.ts";
import { BACK_STEP_HELD, BACK_STEP_PART, SWAY } from "../../../skills/locomotion/back-step/index.ts";
import type { Status, Option } from "../contract/option.ts";
import { asking, blocked, HERE, PLAIN_OPTION, READY, standing } from "./readiness.ts";
import { exitOutcomes, NO_BLOW, STILL, takenFrom } from "./outcomes.ts";
import type { Situation } from "../contract/situation.ts";
import { LEGS, type Readiness } from "../../../skills/framework/action.ts";
import { chosenVariation } from "../../../skills/framework/variations.ts";
import { startOf } from "../situation/start.ts";
import type { Outcome, Terms, TermSources } from "../contract/terms.ts";
import type { FoePhase } from "../../../skills/perception/threat.ts";
import type { OptionContext } from "../contract/context.ts";

/**
 * **The ways a sway ends, split by what the focus is doing as it ends**: `striking` of them with
 * the focus striking, the rest with it clear, each as `outcomes` gives them; as `outcomes` gives
 * them alone, the focus as at the decision, where its trials record none.
 */
function phased(striking: number | undefined, outcomes: (phase: FoePhase | null) => readonly Outcome[]): readonly Outcome[] {
  if (striking === undefined) return outcomes(null);
  const share = Math.min(1, Math.max(0, striking));
  return [...(share > 0 ? outcomes("striking").map((one) => ({ ...one, chance: one.chance * share })) : []),
    ...(share < 1 ? outcomes("clear").map((one) => ({ ...one, chance: one.chance * (1 - share) })) : [])];
}

/** The back step's skill (`BACK_STEP_PART`). */
const SKILL = BACK_STEP_PART.defaults.kind;

/**
 * **The back step**: its action (`BACK_STEP_PART`), the variation a body of `spec` holds, asked on `effector`, facing the focus, to
 * take the body out of a punch's way, for as long as that variation is (`BACK_STEP_HELD`). On offer where
 * what `outcomes` answers of it (measured as a body of `spec` at `hz` whose mind looks `rate`
 * times a second, its world's unless given, and whose command is `delay` steps late, against the focus's body)
 * reads the focus at the range it stands at (`ProfileReading.reach`), the body
 * standing in the back step's carriage (`measuredCarriage` of `SWAY.carriage`, as the Mind reads its carriage), its legs ready
 * and carrying out a carriage asked (`SkillsLegs.leaves`); none for a body it answers nothing of. Once begun it
 * is held till its action ends (`committed`), or, a sway, through its way out and back (`swayed`): an
 * order let go meanwhile leaves the balance to catch a body over its rear foot; the sway then, to
 * `held`, yields to what the Mind would rather (a counter from where it left the two). Its predictor
 * is fitted on forks of fights as a Mind took it, by its variation (`techniqueSkill`), so it runs as
 * long as it did; a variation none is fitted of yet is on offer unpriced (`model`), which no search takes.
 *
 * Its model is its profile's, read where it stands (the range, its velocity against the focus's,
 * `startOf`, the focus's phase and how the two stand): no life dealt, the life its trials lost
 * while they swayed, for their seconds; it leaves the body up where its trials ended, centre to
 * centre (`exitOutcomes`), still, in its carriage; and down in the share of its trials that fell.
 */
export function backStepping(
  { spec, outcomes, walk, hz, rate, delay, falls }: Pick<OptionContext, "spec" | "outcomes" | "walk" | "hz" | "rate" | "delay" | "falls">,
  effector: string,
): readonly Option[] {
  const skill = { skill: techniqueSkill(spec, BACK_STEP_PART.defaults), limb: null };
  const act = outcomes.act("steps", measuredOn(spec, skill, { hz, reaction: null, rate, delay }));
  const carriage = measuredCarriage(SWAY.carriage, spec);
  if (!carriage) return [];
  const held = BACK_STEP_HELD[chosenVariation(spec, SKILL, BACK_STEP_PART.defaults) ?? ""] ?? null;
  const state = { since: null as number | null, id: null as number | null };
  /** Whether its action is asked and has ended. */
  const ended = (now: Situation): boolean => state.id !== null && !now.sight.report.actions.some((action) => action.id === state.id);
  /** Its profile's reading against the focus as the two stand at `at`; null with no focus, or where none reads so. */
  const readingAt = (at: Situation): ProfileReading | null =>
    at.focus ? act?.reading(at.focus.spec, spec, { own: "standing", target: at.foePosture }) ?? null : null;
  /** Start a sway only against a foe that can strike or a blow already on its way. */
  const expectedBy = (reading: ProfileReading, at: Situation): Expected | null =>
    at.apart > reading.reach(at.phase)
      || (state.since === null && at.predictions.pressure.edge(at) === 0 && at.predictions.danger.life === 0)
      ? null
      : reading.expect({ range: at.apart, phase: at.phase, velocity: startOf(at), carriages: at.carriages }, at.focus?.spec ?? null);
  /** What its profile against the focus expects from `at`; null where none reads it there. */
  const expected = (at: Situation): Expected | null => {
    const reading = readingAt(at);
    return reading && expectedBy(reading, at);
  };
  /** Whether the focus stands where its strikes reach, or has a blow already on its way. */
  const threatened = (at: Situation): boolean =>
    at.focus !== null && (at.range <= at.predictions.pressure.edge(at) || at.predictions.danger.life !== 0);
  const NO_PROFILE = notPriced("no profile against its focus");
  const stale = act?.stale ?? [];
  /** A reading's source with what has changed since its profiles were measured (`ActOutcomes.stale`); made once a source. */
  const staled = remembered((source: Source): Source => staler(source, stale));
  /**
   * Where each answer of its price comes from (`Terms.from`), by its reading's source. Its
   * seconds, the life it loses and where it leaves the body are all its trials'. It throws no
   * blow. Made once a source.
   */
  const fromOf = remembered((source: Source): TermSources =>
    Object.freeze({ duration: source, dealt: NO_BLOW, taken: takenFrom(source), leaves: source }));
  const NO_FOE = blocked("no threat within the back step's measured range");
  const CARRIAGE = blocked("not standing in the back step's carriage");
  const LEFT = blocked("the legs leave a carriage asked undone");
  /** Whether it can begin or go on now. */
  const readiness = (now: Situation): Readiness => {
    const legs = legsReadiness(now.sight.view);
    if (legs.kind !== "ready") return legs;
    if (now.sight.legs.leaves.includes("carriage")) return LEFT;
    // Begun, it goes on wherever the sway takes the two.
    if (state.since !== null) return READY;
    if (!standing(now) || now.carriages.own !== carriage) return CARRIAGE;
    // With no outcome model yet it is on offer at a threat and has no price, for forks to fit one.
    return (act ? expected(now) : threatened(now)) ? READY : NO_FOE;
  };
  return [{
    ...PLAIN_OPTION, name: () => "back step", kind: "back step", state,
    entry: (now) => ({ readiness: readiness(now), claims: LEGS }),
    status(now): Status {
      if (!held) return ended(now) ? "over" : "committed";
      return state.since === null || now.time < state.since + held.swayed ? "committed"
        : now.time < state.since + held.held ? "yields"
        : "over";
    },
    begin(now) {
      state.since = now.time;
      state.id = null;
    },
    end() {
      state.since = null;
      state.id = null;
    },
    reads: (now) => {
      const focus = now.focus;
      const reading = focus && act?.reading(focus.spec, spec);
      return [{ what: "back step", source: focus && reading ? staled(reading.source(focus.spec)) : NO_PROFILE }];
    },
    model(at): Terms | null {
      if (!standing(at) || at.carriages.own !== carriage) return null;
      const focus = at.focus;
      const reading = readingAt(at);
      const expect = reading && expectedBy(reading, at);
      if (!focus || !reading || !expect) return null;
      return {
        duration: expect.seconds,
        dealt: 0,
        taken: expect.taken,
        orders: 0,
        outcomes: phased(expect.exit?.striking, (phase) =>
          exitOutcomes(at, expect.exit, expect.down, falls.lands(at), { velocity: STILL, carriage, ...(phase ? { phase } : {}) })),
        from: fromOf(staled(reading.source(focus.spec))),
      };
    },
    step(now) {
      state.id ??= now.sight.actions.instance();
      const actions = [{ id: state.id, action: SKILL, effector, target: HERE }];
      const asked = walk.kept(now, { move: null, face: walk.facing(now), actions }, null);
      return { asked, holds: asking(now, asked) };
    },
  }];
}

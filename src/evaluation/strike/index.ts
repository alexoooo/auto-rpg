import { describeMind } from "../../minds/catalog/catalog.ts";
import { isRefused } from "../../core/refusal.ts";
/**
 * **The Strike drill**: does a strike skill, thrown once, land on
 * the mark it was asked, and come back without felling the striker? Each rung is a protocol
 * (`still`: a still target, and `sampled`, its starts drawn at random, moving or still;
 * `walk`: one walked to, asked settled or still walking; a fight's moments, `fight`, and over many
 * fights, `fights`; and starts drawn at random at a foe fighting back, `sparring-bite` and
 * `sparring-laid`), its trials laid out by body, mark, hand, offset and range. The subject is a
 * mind and one of its skills (`option-standard/straight-punch`), and what its striker holds where it
 * names a loadout (`option-standard/club-swing@buckler,club`, its left hand first); a drill script
 * (`DrillConfig`) orders the skill, so the skill, its executor's settings and the body's
 * other parts are the mind's.
 */
import type { AttributeOverrides } from "../../core/bodies/character-attributes.ts";
import type { SkillChoices } from "../../core/bodies/spec/body.ts";
import { BODY_MODELS, characterSkills, modelHoldingChecked } from "../../core/bodies/models.ts";
import { CARRIED, loadoutFaults, loadoutKey, type Carried, type Loadout } from "../../core/bodies/items/carried.ts";
import { recordingKey } from "../../core/world/recording.ts";
import { mindJson, mindSubject, type Evaluation, type Json, type Subject, type SubjectChoice } from "../evaluation.ts";
import { sha256Text } from "../sha256.ts";
import type { StrikeReading } from "./read.ts";
import { stepBlows } from "../contest.ts";
import { barScore, graded, releasedScore } from "./score.ts";
import { FALL_PRICE, JUDGES } from "../table/judge.ts";
import { createStrikeCases, limbOf, type StrikeCondition } from "./cases.ts";
import { type GameContext, perContext } from "../../game/context.ts";

/**
 * Where a trial was thrown: the still rung's offset and gap (and its target, and how its striker
 * first moves, where it names them), or a fight's foe and moment.
 */
const whereOf = (condition: StrikeCondition) => {
  if ("foe" in condition) {
    const gap = condition.gap === undefined ? "" : `gap ${condition.gap} m, `;
    return `${condition.foe}, ${gap}moment ${condition.moment}`;
  }
  const target = condition.target ? `${condition.target}, ` : "";
  const approach = condition.approach
    ? `moving ${condition.approach.way} degrees off the line at ${condition.approach.speed} m/s for ${condition.approach.seconds} s, `
    : "";
  const start = condition.start ? `, ${condition.start}` : "";
  return `${target}${approach}across ${condition.across} m, gap ${condition.gap} m${start}`;
};

/** The strike drilled when none is named: Option Mind's straight punch. */
const DRILLED = ["option-standard/straight-punch"];

/**
 * A subject given whole (a file or JSON): its mind and skill, and the character its bodies take
 * and the skills' variations they have where it names them (`character`, `variations`, as a preset's).
 */
function givenSubject(one: Exclude<SubjectChoice[number], string>): Subject {
  const value = one.value as {
    readonly mind: Json;
    readonly character?: AttributeOverrides;
    readonly variations?: SkillChoices;
  };
  const subject = mindSubject(one.id, one.label, value.mind, {
    ...one,
    character: one.character ?? value.character,
    variations: one.variations ?? value.variations,
  });
  return { ...subject, value: one.value };
}

/** The loadout `key` names, its left hand first (`buckler,club`), as `loadoutKey` writes it. */
function loadoutNamed(key: string): Loadout {
  const [left, right, ...more] = key.split(",");
  const loadout = { left: left as Carried, right: right as Carried };
  const faults = more.length || right === undefined ? ["name both hands, left first"] : loadoutFaults(loadout);
  if (faults.length) throw new Error(`${key} is no loadout: ${faults.join("; ")} (${CARRIED.join(", ")})`);
  return loadout;
}

/**
 * The hit points the left side's hands dealt the other side in the blows of the step just played
 * (`BlowSide.damage`), each raised to `power`, a second (`stepBlows`): a learning percept's.
 */
const handBlows = (built: Parameters<typeof stepBlows>[0], power: number): number =>
  stepBlows(built, (left, right) => left.segment.startsWith("hand.") ? right.damage ** power : 0);

/** Contact outcomes and diagnostic failures; an observation with incomplete motion coverage cannot pass. */
const strikeOutcome = (reading: StrikeReading) => {
  if (reading.motion?.chatter) return { label: "uncontrolled", passed: false };
  if (reading.motion && reading.began !== null) return { label: "unverified", passed: false };
  return { label: reading.outcome, passed: reading.outcome === "landed" };
};

export const createStrikeIndex = perContext((context: GameContext) => {
  const { minds: MINDS } = context.catalog;
  const { STRIKE_CASES } = createStrikeCases(context);

  /** A strike named (`<mind>/<skill>`, `skillSubject`) or given whole (`givenSubject`), as a subject; `none` where nothing is named. */
  const strikeSubjects = (choice: SubjectChoice, none: readonly string[]): readonly Subject[] =>
    (choice.length > 0 ? choice : none).map((one) => typeof one !== "string" ? givenSubject(one) : skillSubject(one));

  /**
   * The skills `preset`'s Options strike by on each body it fits holding `held` (empty hands where
   * none), its character having `variations` in place of its own of the same skills (none: its own).
   */
  const strikeSkills = (preset: (typeof MINDS)[string], carried: Loadout | undefined, variations?: SkillChoices): readonly string[] =>
    [...new Set(BODY_MODELS.filter(model => !preset.models || preset.models.includes(model)).flatMap(model => {
      const spec = modelHoldingChecked(
        model,
        carried ?? { left: "empty", right: "empty" },
        preset.character,
        characterSkills(model, variations),
      );
      if (isRefused(spec)) return [];
      return describeMind(context.catalog, spec, preset.config)?.executors.map(executor => executor.kind) ?? [];
    }))];

  /**
   * A preset's strike as a subject: `<mind>/<skill>`, a skill its Options strike by, its parts the
   * mind's config and the skill; with `@<left>,<right>`, its striker holding that loadout, a part of its own.
   * A skill its bodies' characters do not hold but may (`SkillOffer`, a variation picked) is thrown
   * holding its first variation that gives it; a `+<skill>/<variation>` after the name holds another (`variedSubjects`).
   */
  function skillSubject(name: string): Subject {
    const at = name.lastIndexOf("@");
    const named = at < 0 ? name : name.slice(0, at);
    const carried = at < 0 ? undefined : loadoutNamed(name.slice(at + 1));
    const slash = named.indexOf("/");
    const id = slash < 0 ? named : named.slice(0, slash);
    const preset = Object.hasOwn(MINDS, id) ? MINDS[id]! : null;
    if (!preset) {
      const minds = Object.keys(MINDS).join(", ");
      throw new Error(`${name} is no strike: name a mind and its skill, <mind>/<skill>[@<left>,<right>] (${minds})`);
    }
    const skills = strikeSkills(preset, carried);
    const skill = slash < 0 ? skills[0] : named.slice(slash + 1);
    // A skill its Options do not strike by is thrown holding the first of its variations that gives it.
    let picked: string | undefined;
    if (skill !== undefined && !skills.includes(skill)) {
      const offer = context.catalog.skills().find((one) => one.skill === skill);
      const variations = offer?.variations.map((variation) => `${skill}/${variation}`);
      picked = variations?.find((one) => strikeSkills(preset, carried, [one]).includes(skill));
    }
    if (skill === undefined || !skills.includes(skill) && picked === undefined) {
      throw new Error(`${id} has no skill ${skill ?? ""}: one of ${skills.join(", ") || "none"}`);
    }
    const value = { mind: mindJson(preset.config), skill, ...(carried === undefined ? {} : { held: carried }) };
    const seat = picked === undefined ? preset : { ...preset, variations: [picked] };
    const subject = mindSubject(id, preset.label, value.mind, seat);
    const holding = carried === undefined ? "" : loadoutKey(carried);
    const idHolding = carried === undefined ? "" : `@${holding}`;
    const labelHolding = carried === undefined ? "" : `, holding ${holding}`;
    return { ...subject, id: `${id}/${skill}${idHolding}`, label: `${preset.label}: ${skill}${labelHolding}`, value };
  }

  const STRIKE: Evaluation<StrikeCondition, StrikeReading> = {
    id: "strike",
    title: "The Strike drill",
    group: "skills",
    question: "Does a strike skill, thrown once, land on its mark and come back without felling the striker?",
    protocols: STRIKE_CASES,
    defaultProtocol: "still",
    analysis: {},
    subjects: (choice) => strikeSubjects(choice, DRILLED),
    outcome: strikeOutcome,
    /**
     * A learning environment's terms: `value`, the trial's value as its cell reads it (`JUDGES`,
     * a fall at `FALL_PRICE`), graded as research scores it (`graded`), null where the trial does not
     * count; the human-reference comparison score, an overhead blow's as its swing lets go (`releasedScore`),
     * whether the completed action landed physically, and, where the limb met nothing on the mark,
     * how far short of its aim it stayed at its nearest, m, to 0.5.
     */
    terms: {
      value: (reading, condition) => {
        const { label } = strikeOutcome(reading);
        const value = JUDGES.strike.value(JUDGES.strike.keep(reading, undefined), label, FALL_PRICE);
        return value === null ? null : graded(value, reading, "hand" in condition ? condition.hand : null, label === "landed");
      },
      score: (reading, condition) => barScore(reading, "hand" in condition ? condition.hand : null),
      released: (reading) => releasedScore(reading),
      met: (reading) => reading.outcome === "landed" ? 1 : 0,
      short: (reading) => reading.hit ? 0 : Math.min(reading.nearest ?? Infinity, .5),
    },
    /**
     * A learning environment's percepts, each a second: `unmet`, how many fields of their last goal
     * the striker's legs left undone (`LegsReport.unmet`), 0 for a mind that runs no skills; `dealt`,
     * the hit points the striker's hands dealt the other side in the blows of the step just played
     * (`BlowSide.damage`), over the step's seconds, so that summed over a decision it pays each blow
     * once as it lands; `heavy`, the same with each blow's hit points squared, so that one heavy blow
     * pays more than the grazes that add up to it.
     */
    percepts: {
      unmet: (built) => built.duel.duelists.left.minded.skills?.report.legs.unmet.fields.length ?? 0,
      dealt: (built) => handBlows(built, 1),
      heavy: (built) => handBlows(built, 2),
    },
    figures: [
      {
        name: "landed",
        unit: "share of trials",
        kind: "rate",
        better: "higher",
        of: (r) => r.outcome === "landed",
      },
      {
        name: "landed on the body",
        unit: "share of blows that met the target past its arms",
        kind: "rate",
        better: "higher",
        of: (r) => r.outcome === "landed" || r.outcome === "weak" || r.outcome === "elsewhere" ? r.outcome === "landed" : null,
      },
      {
        name: "admitted",
        unit: "share of trials",
        kind: "rate",
        better: "higher",
        of: (r) => r.began !== null,
      },
      {
        name: "to contact",
        unit: "s from the action's start to the mark, the median",
        kind: "median",
        better: "lower",
        of: (r) => r.hit && r.began !== null ? r.hit.time - r.began : null,
      },
      {
        name: "from ready",
        unit: "s from the first step the drill was ready to the mark, the median",
        kind: "median",
        better: "lower",
        of: (r) => r.hit && r.ready !== null ? r.hit.time - r.ready : null,
      },
      {
        name: "speed",
        unit: "m/s over the striking point's last 0.1 m to the mark, the median",
        kind: "median",
        better: "higher",
        of: (r) => r.hit?.speed ?? null,
      },
      {
        name: "mass",
        unit: "kg the striking limb met on its own side, the median",
        kind: "median",
        better: "higher",
        of: (r) => r.hit?.kg ?? null,
      },
      {
        name: "energy",
        unit: "J on the mark, the median",
        kind: "median",
        better: "higher",
        of: (r) => r.hit?.energy ?? null,
      },
      {
        name: "return",
        unit: "s from the release, the median",
        kind: "median",
        better: "lower",
        of: (r) => r.released !== null && r.ended !== null ? r.ended - r.released : null,
      },
      {
        name: "fell",
        unit: "share of trials",
        kind: "rate",
        better: "lower",
        of: (r) => r.down,
      },
      {
        name: "felled",
        unit: "share of actions begun at a standing target, the target down by the trial's end",
        kind: "rate",
        better: "higher",
        of: (r) => r.felled ?? null,
      },
      {
        name: "taken",
        unit: "hit points the striker lost in its contacts with the target, the mean",
        kind: "mean",
        better: "lower",
        of: (r) => r.taken ?? null,
      },
      {
        name: "unobstructed wrist chatter",
        unit: "share of observed swings",
        kind: "rate",
        better: "lower",
        of: (r) => r.motion?.chatter ?? null,
      },
      {
        name: "settled at ownership release",
        unit: "share of observed releases",
        kind: "rate",
        better: "higher",
        of: (r) => r.motion?.guard.settledAtRelease ?? null,
      },
    ],
    /** Each subject's trials as a table, in the conditions' order. */
    summary({ subjects, cases }) {
      const f = (x: number | null | undefined, d = 2) => x === null || x === undefined ? "-" : x.toFixed(d);
      const rows = cases.map(({ subjects: [id], condition, reading }) => ({
        subject: id,
        ...reading,
        model: condition.model,
        mark: condition.mark,
        limb: limbOf(condition),
        where: whereOf(condition),
      }));
      return {
        lines: subjects.flatMap((subject) => [
          `${subject.label} (${sha256Text(recordingKey(subject.value)).slice(0, 16)})`,
          "",
          "| Model | Mark | Limb | Where | Outcome | Reason | To contact, s | Speed, m/s | Mass, kg | Straight, cos | "
            + "Energy, J | Return, s |",
          "|---|---|---|---|---|---|---|---|---|---|---|---|",
          ...rows.filter((row) => row.subject === subject.id).map((r) => {
            const toContact = f(r.hit && r.began !== null ? r.hit.time - r.began : null);
            const hit = `${f(r.hit?.speed)} | ${f(r.hit?.kg)} | ${f(r.hit?.straight)} | ${f(r.hit?.energy)}`;
            const back = f(r.released !== null && r.ended !== null ? r.ended - r.released : null);
            const trial = `${r.model} | ${r.mark} | ${r.limb} | ${r.where} | ${r.outcome} | ${r.reason || "-"}`;
            return `| ${trial} | ${toContact} | ${hit} | ${back} |`;
          }),
          "",
          ...rows.filter(row => row.subject === subject.id && row.motion).flatMap(row => [
            `${row.mark}: motion observation; course, clearance and physical stroke-end coverage incomplete.`,
            "",
            "| Executor phase | From, s | To, s | Club travel, deg | Chest travel, deg | "
              + "Largest wrist reversal lower bound, deg | Contact steps |",
            "|---|---|---|---|---|---|---|",
            ...row.motion!.intervals.map(interval => {
              const club = f(interval.clubTravel * 180 / Math.PI);
              const chest = f(interval.chestTravel * 180 / Math.PI);
              const wrist = f(Math.max(...interval.wrist.map(channel => channel.leastReversal)) * 180 / Math.PI);
              const span = `${interval.label} | ${f(interval.from)} | ${f(interval.to)}`;
              return `| ${span} | ${club} | ${chest} | ${wrist} | ${interval.contactSteps} |`;
            }),
            "",
            `Settled at ownership release: ${row.motion!.guard.settledAtRelease ?? "unreached"}; `
              + `verified guard hold at ${f(row.motion!.guard.recovered)} s.`,
            "",
          ]),
        ]),
        json: rows.map(({ subject, model, mark, limb, where, outcome }) => ({ subject, model, mark, limb, where, outcome })),
      };
    },
  };

  return { strikeSubjects, STRIKE };
});

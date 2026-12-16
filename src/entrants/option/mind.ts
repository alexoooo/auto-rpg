import type { MindPreset } from "../../minds/index.ts";
import type { OptionMindConfig } from "../../minds/option/index.ts";
import { deepFreeze } from "../../core/state.ts";

/**
 * Its Option configuration names no Options, so it fights by every one registered (`optionsOf`),
 * of which a body offers those whose skill it fits, with the limbs it has (`skillsOf`). It looks
 * for a change it watches at 60 Hz, every other control step (`OptionMindConfig.rate`), where its
 * strike and gait profiles are measured. It searches by tree, each leaf the value fitted to what
 * followed, weighed by when it says the life comes (`leaf` fitted-when), each state worth the mean
 * of its lines by their runs (`best` 0), at aggression 4, a blow's worth falling by 0.3 a second
 * along a line (`initiative`).
 */
const OPTION_DEFAULTS: OptionMindConfig = deepFreeze({
  kind: "option",
  chooser: { kind: "tree", leaf: "fitted-when", best: 0, objective: { kind: "few-terms", aggression: 4, initiative: .3 } },
  rate: 60,
});

/**
 * **The settings every body shares** (`option-standard`). A fix, or a gain in scale or speed, is
 * every body's; only what was chosen for one situation is a body's own. The fixes make prices
 * truer: the leaf is the fitted value, weighed by when it says the life comes, which stands
 * aside on a body it was not fitted on (`fittedOn`); the foe goes where the record's foes went
 * from such a state (`goes` measured), where fitted on both bodies, else is kept moving over a
 * line's first half second (`carry`); a walk starts at its speed along its way (`walkStart` signed) and a sway
 * leaves the body by its own steps (`sways` own); each Option, a walk by each navigator among
 * them, is searched as a line of its own. Its search keeps its work: each line at its root
 * starts from what its last search found past its first step, fading by half in 0.5 s, its first
 * step priced afresh (`keeps`). It keeps the target an Option runs at for a while
 * (`Deciding.keep`) and reads no measured switch costs (`switches`): those in place charge every
 * kind nothing, and a Mind that reads them keeps no choice from one decision to the next. Without
 * them the empty-handed Warrior changes what it runs about one time fewer a second and fights
 * no worse: 62 of 110 bouts won against itself with them, and the empty-handed Skeleton knocked
 * out as often. Its runs are guided by what the record's bodies took (`prior` took, PUCT), where the prior
 * was fitted on both bodies, else by their worths alone. What each Option deals and takes is its
 * model's price corrected by what the record's bodies dealt and took a second while one ran beyond
 * it (`brings` measured), where that was fitted on both bodies, else its model's price alone; and how often a body holding or walking
 * falls, and where the fall leaves it, as the record's fell (`falls` measured), where fitted on
 * both bodies, else as the clinch's numbers say; and a try on the ground (a way up, a regain) as
 * long, and ending as, as the record's tries did (`ground` measured), where fitted, else as its
 * drill's profile or a guess says. A strike is priced until it hands its limb on, at its exit
 * (`strikesTo` exit), not until the limb is back. The gain is in its timing: it looks for a change it watches 20 times a second
 * and searches every 0.1 s. On the empty-handed Warrior, searching every 0.1 s beats 0.2 s, and
 * 20 Hz plays 60 Hz even for a sixth less thinking; the rat plays the Warrior as it did at
 * 60 Hz every 0.2 s (`docs/approaches.md`).
 */
const SHARED = deepFreeze({
  kind: "option",
  chooser: { kind: "tree", leaf: "fitted-when", carry: .5, keeps: .5, prior: "took" },
  predictions: {
    kind: "measured",
    walkStart: "signed",
    sways: "own",
    brings: "measured",
    falls: "measured",
    ground: "measured",
    strikesTo: "exit",
    goes: "measured",
  },
  rate: 20,
  rethink: .1,
}) satisfies OptionMindConfig;

/**
 * `option-tuned`: the shared settings, each state worth its lines' mean (`best` 0) at aggression 4
 * and initiative 0.3, and a walk timed as the record's walks arrived (`walks` measured), as read on
 * the empty-handed man; and, its mirror's search guided by the prior fitted on it, 10 runs a search,
 * which plays as 50 do.
 */
const LEAN = deepFreeze({
  ...SHARED,
  chooser: { ...SHARED.chooser, best: 0, runs: 10, objective: { kind: "few-terms", aggression: 4, initiative: .3 } },
  predictions: { ...SHARED.predictions, walks: "measured" },
}) satisfies OptionMindConfig;

/** `option-tuned` with one of its chooser's settings, its objective's or its own (`OptionMindConfig`) set to `value`. */
const chooserSet = (key: string, value: number): OptionMindConfig => ({ ...LEAN, chooser: { ...LEAN.chooser, [key]: value } });
const objectiveSet = (key: string, value: number): OptionMindConfig => {
  const objective = { ...LEAN.chooser.objective, [key]: value };
  return { ...LEAN, chooser: { ...LEAN.chooser, objective } };
};
const mindSet = (key: string, value: number): OptionMindConfig => ({ ...LEAN, [key]: value });

/**
 * **`option-tuned` with one setting changed**, each value its own preset (`option-tuned-<setting>-<value>`),
 * tried in the hub one at a time: its aggression and initiative, how much a state's best line
 * counts (`best`), its runs a search, how far the foe is carried on (`carry`) and its search's work
 * kept (`keeps`), how often it searches (`rethink`, s) and looks (`rate`, Hz).
 */
const ONE_SETTING: Readonly<Record<string, MindPreset>> = Object.fromEntries(([
  ["aggression", [3, 5, 6], objectiveSet],
  ["initiative", [.15, .5, .6], objectiveSet],
  ["best", [.5, 1], chooserSet],
  ["runs", [5, 20], chooserSet],
  ["carry", [.25, .75], chooserSet],
  ["keeps", [.25, .75], chooserSet],
  ["rethink", [.05, .2], mindSet],
  ["rate", [10, 40], mindSet],
] as const).flatMap(([setting, values, set]) => values.map((value) => {
  return [`option-tuned-${setting}-${value}`, { label: `Tuned, ${setting} ${value}`, config: set(setting, value) }];
})));

/**
 * **`option-tuned` without one of what it reads measured**, each its own preset
 * (`option-tuned-without-<reading>`), tried in the hub one at a time: what its Options bring
 * (`brings`), where a foe goes (`goes`), how a body
 * falls (`falls`), a try on the ground (`ground`), how long a walk takes (`walks`), each then
 * as its model or a hand's number says; and what guides its search's runs (`prior`), then its
 * Options' worths alone. What says which measured reading a way of fighting comes from. And with
 * the one every body's leaves out (`option-tuned-with-switches`): what letting a running Option
 * go costs as forks measured it, in place of keeping its target a while.
 */
const WITHOUT: Readonly<Record<string, MindPreset>> = Object.fromEntries([
  ...(["brings", "goes", "falls", "ground", "walks"] as const).map((reading) => {
    const { [reading]: _measured, ...predictions } = LEAN.predictions;
    return [reading, { ...LEAN, predictions }] as const;
  }),
  (() => {
    const { prior: _took, ...chooser } = LEAN.chooser;
    return ["prior", { ...LEAN, chooser }] as const;
  })(),
].map(([reading, config]) => [`option-tuned-without-${reading}`, { label: `Tuned, without measured ${reading}`, config }]));

/**
 * Its config, on any body it fits, for fights and for measuring its profiles (`option-base`); and the
 * drills' mind (`option-ranked`), on no menu: on its priors (`PRIOR_PREDICTIONS`), its options run
 * by their rank (`RANKED_CHOOSER`), nothing priced, searched or drawn. A drill (the table's cells,
 * their opponents, a skill's search) drives a skill fast and the same each time, and no profile
 * decides what its mind does there.
 *
 * The bodies' defaults are built on the settings every body shares (`option-standard`), each adding
 * only what was chosen for its situation. The empty-handed man's (`option-tuned`) adds the mean
 * backup at aggression 4 and initiative 0.3, its walks timed as the mirror's walks were measured
 * to arrive, which beat its gait's braking rule. The rat's (`option-aggressive`) presses its attack:
 * each state worth its best line (`best` 1), at aggression 5 and initiative 0.3, so it bites the
 * Warrior more often than it waits.
 *
 * Two fixed opponents keep the old catalogue pressure to play a new Mind against: the Mind as it first searched
 * (`option-original`: the tail's leaf, each state worth its best line, the few terms as they stand),
 * and `option-tuned` as it was before its rebuild by measurement (`option-premeasured`): the fitted
 * leaf, the foe carried on, looking ten times a second, and nothing that its rebuild measured.
 */
export const OPTION_PRESETS: Readonly<Record<string, MindPreset>> = deepFreeze({
  "option-base": { label: "Base", config: OPTION_DEFAULTS },
  "option-ranked": {
    label: "Ranked (drills)",
    config: { ...OPTION_DEFAULTS, chooser: { kind: "ranked" }, predictions: { kind: "prior" } },
    offered: false,
  },
  "option-standard": { label: "Standard", config: SHARED },
  "option-aggressive": {
    label: "Aggressive (tuned on the rat)",
    config: { ...SHARED, chooser: { ...SHARED.chooser, best: 1, objective: { kind: "few-terms", aggression: 5, initiative: .3 } } },
  },
  "option-original": {
    label: "Original (yardstick)",
    config: { ...OPTION_DEFAULTS, chooser: { kind: "tree" }, predictions: { kind: "measured", pressure: "catalogue" } },
  },
  "option-tuned": { label: "Tuned (on the Warrior)", config: LEAN },
  "option-independent": {
    label: "Tuned, independent opponent estimate",
    config: { ...LEAN, predictions: { ...LEAN.predictions, pressure: "independent" } },
  },
  "option-observed": {
    label: "Tuned, observed opponent pressure",
    config: { ...LEAN, predictions: { ...LEAN.predictions, pressure: "observed" } },
  },
  ...ONE_SETTING,
  ...WITHOUT,
  "option-tuned-with-switches": {
    label: "Tuned, with measured switch costs",
    config: { ...LEAN, predictions: { ...LEAN.predictions, switches: "measured" } },
  },
  "option-imitator": { label: "Learned from tree (unarmed Warrior)", models: ["man"], config: { ...LEAN, chooser: { kind: "learned" } } },
  "option-relabelled": {
    label: "Learned from tree on learner decisions (unarmed Warrior)",
    models: ["man"],
    config: { ...LEAN, chooser: { kind: "learned", fit: "learner-states" } },
  },
  "option-outcomes": {
    label: "Learned from outcomes (unarmed Warrior)",
    models: ["man"],
    config: { ...LEAN, chooser: { kind: "learned", fit: "outcomes" } },
  },
  "option-premeasured": {
    label: "Tuned, before measurement",
    config: {
      kind: "option",
      chooser: { kind: "tree", leaf: "fitted", best: 0, objective: { kind: "few-terms", aggression: 4, initiative: .3 }, carry: .5 },
      rate: 10,
      predictions: { kind: "measured", pressure: "catalogue", walkStart: "signed", sways: "own" },
    },
  },
});

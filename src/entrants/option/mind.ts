import type { MindPreset } from "../../minds/index.ts";
import type { OptionMindConfig } from "../../minds/option/index.ts";
import { deepFreeze } from "../../core/state.ts";

/**
 * Its Option configuration names no Options, so it fights by every one registered (`optionsOf`),
 * of which a body offers those whose skill it fits, with the limbs it has (`skillsOf`). It looks
 * for a change it watches at 60 Hz, every other control step (`OptionMindConfig.rate`), where its
 * strike and gait profiles are measured. It searches by tree, each leaf the state value, fitted to
 * what followed, weighed by when it says the life comes (`leaf` state-value-by-when), each state worth the mean
 * of its lines by their runs (`best` 0), at aggression 4, a blow's worth falling by 0.3 a second
 * along a line (`initiative`).
 */
const OPTION_DEFAULTS: OptionMindConfig = deepFreeze({
  kind: "option",
  chooser: { kind: "tree", leaf: "state-value-by-when", best: 0, objective: { kind: "few-terms", aggression: 4, initiative: .3 } },
  rate: 60,
});

/**
 * **The settings every body shares** (`option-standard`). A fix, or a gain in scale or speed, is
 * every body's; only what was chosen for one situation is a body's own. The fixes make prices
 * truer: the leaf is the state value, weighed by when it says the life comes, which stands
 * aside on a body it was not fitted on (`fittedOn`); the foe goes where the record's foes went
 * from such a state (`foeMovement` measured), where fitted on both bodies, else is kept moving over a
 * line's first half second (`carry`); a walk starts at its speed along its way (`walkStart` signed) and a sway
 * leaves the body by its own steps (`sways` own); each Option, a walk by each navigator among
 * them, is searched as a line of its own. Its search keeps its work: each line at its root
 * starts from what its last search found past its first step, fading by half in 0.5 s, its first
 * step priced afresh (`keeps`). It keeps the target an Option runs at for a while
 * (`Deciding.keep`) and reads no measured switch cost (`switchCost`): those in place charge every
 * kind nothing, and a Mind that reads them keeps no choice from one decision to the next. Without
 * them the empty-handed Warrior changes what it runs about one time fewer a second and fights
 * no worse: 62 of 110 bouts won against itself with them, and the empty-handed Skeleton knocked
 * out as often. Its runs are guided by what the record's bodies took (`prior` took, PUCT), where the prior
 * was fitted on both bodies, else by their worths alone. What each Option deals and takes is its
 * model's price corrected by what the record's bodies dealt and took a second while one ran beyond
 * it (`optionLifeCorrection` measured), where that was fitted on both bodies, else its model's
 * price alone; and how often a body holding or walking
 * falls, and where the fall leaves it, as the record's fell (`fallRate` measured), where fitted on
 * both bodies, else as the clinch's numbers say; and a try on the ground (a way up, a regain) as
 * long, and ending as, as the record's tries did (`groundTryOutcome` measured), where fitted, else as its
 * drill's profile or a guess says. A strike is priced until it hands its limb on, at its exit
 * (`strikesTo` exit), not until the limb is back. The gain is in its timing: it looks for a change it watches 20 times a second
 * and searches every 0.1 s. On the empty-handed Warrior, searching every 0.1 s beats 0.2 s, and
 * 20 Hz plays 60 Hz even for a sixth less thinking; the rat plays the Warrior as it did at
 * 60 Hz every 0.2 s (`docs/approaches.md`).
 */
const SHARED = deepFreeze({
  kind: "option",
  chooser: { kind: "tree", leaf: "state-value-by-when", carry: .5, keeps: .5, prior: "took" },
  predictions: {
    kind: "measured",
    walkStart: "signed",
    sways: "own",
    optionLifeCorrection: "measured",
    fallRate: "measured",
    groundTryOutcome: "measured",
    strikesTo: "exit",
    foeMovement: "measured",
  },
  rate: 20,
  rethink: .1,
}) satisfies OptionMindConfig;

/**
 * `option-tuned`: the shared settings, each state worth its lines' mean (`best` 0) at aggression 4
 * and initiative 0.3, and a walk timed as the record's walks arrived (`walkArrivalTime` measured), as read on
 * the empty-handed man; and, its mirror's search guided by the prior fitted on it, 10 runs a search,
 * which plays as 50 do.
 */
const LEAN = deepFreeze({
  ...SHARED,
  chooser: { ...SHARED.chooser, best: 0, runs: 10, objective: { kind: "few-terms", aggression: 4, initiative: .3 } },
  predictions: { ...SHARED.predictions, walkArrivalTime: "measured" },
}) satisfies OptionMindConfig;

/**
 * **The presets something needs a name for**: each body's default (`catalog.ts`) and the drills' Mind. Every other way
 * of setting the Option Mind is its config, as the Mind editor builds it.
 *
 * The drills' Mind (`option-ranked`), on no menu: the Option defaults on their priors (`PRIOR_PREDICTIONS`), its
 * options run by their rank (`RANKED_CHOOSER`), nothing priced, searched or drawn. A drill (the table's cells, their
 * opponents, a skill's search) drives a skill fast and the same each time, and no profile decides what its mind does
 * there.
 *
 * The bodies' defaults are built on the settings every body shares (`option-standard`), each adding only what was
 * chosen for its situation. The empty-handed man's (`option-tuned`) adds the mean backup at aggression 4 and initiative
 * 0.3, its walks timed as the mirror's walks were measured to arrive, which beat its gait's braking rule. The rat's
 * (`option-aggressive`) presses its attack: each state worth its best line (`best` 1), at aggression 5 and initiative
 * 0.3, so it bites the Warrior more often than it waits.
 */
export const OPTION_PRESETS: Readonly<Record<string, MindPreset>> = deepFreeze({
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
  "option-tuned": { label: "Tuned (on the Warrior)", config: LEAN },
});

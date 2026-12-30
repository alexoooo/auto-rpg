import type { MindPreset } from "../../minds/index.ts";
import {
  BACK_STEP_OPTION, BRACE_OPTION, BRACE_TUMBLING_OPTION, COVER_OPTION, FLATTEN_OPTION, GUARD_OPTION, HOLD_OPTION, ORDERS_OPTION,
  RISE_AND_REST, STRIKE_OPTIONS, WALK_OPTION, WAY_UP_OPTION, type OptionMindConfig,
} from "../../minds/option/index.ts";
import type { ConfigFor } from "../../parts/index.ts";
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

/** The Option defaults run by their rank, on their priors: nothing priced, searched or drawn. */
const RANKED: OptionMindConfig = deepFreeze({ ...OPTION_DEFAULTS, chooser: { kind: "ranked" }, predictions: { kind: "prior" } });

/**
 * **The settings every body shares** (`option-standard`). A fix, or a gain in scale or speed, is
 * every body's; only what was chosen for one situation is a body's own. The fixes make prices
 * truer: the leaf is the state value, weighed by when it says the life comes, which stands
 * aside on a body it was not fitted on (`fittedOn`); the foe is kept moving over a
 * line's first half second (`carry`); a walk starts at its speed along its way (`walkStart` signed) and a sway
 * leaves the body by its own steps (`sways` own); each Option, a walk by each navigator among
 * them, is searched as a line of its own. Its search keeps its work: each line at its root
 * starts from what its last search found past its first step, fading by half in 0.5 s, its first
 * step priced afresh (`keeps`). It keeps the target an Option runs at for a while
 * (`Deciding.keep`). Its runs are guided by what the record's bodies took (`prior` took, PUCT), where the prior
 * was fitted on both bodies, else by their worths alone. A strike is priced until it hands its limb on, at its exit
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
    strikesTo: "exit",
  },
  rate: 20,
  rethink: .1,
}) satisfies OptionMindConfig;

/** Every Option on offer, in the order registered, each by its defaults but the walk and the flatten, which are as given. */
const offeredWith = (
  walk: typeof WALK_OPTION.defaults,
  flatten: typeof FLATTEN_OPTION.defaults,
): readonly ConfigFor<"option">[] => deepFreeze([
  ORDERS_OPTION.defaults,
  ...Object.values(STRIKE_OPTIONS).map((part) => part.defaults),
  walk,
  ...[BACK_STEP_OPTION, BRACE_TUMBLING_OPTION, WAY_UP_OPTION].map((part) => part.defaults),
  flatten,
  ...[COVER_OPTION, HOLD_OPTION, GUARD_OPTION, BRACE_OPTION].map((part) => part.defaults),
]);

/** A walk that leaves a run to orders (`picks` first): among foes a jog falls more, and is priced quicker than it is. */
const WALKS = deepFreeze({ ...WALK_OPTION.defaults, picks: "first" as const });

/**
 * The empty-handed Warrior's Options. His walk slows into its site no further than the strike
 * it goes to may start at (`arrive` entering), and goes facing its way where that gets him there sooner (`turned` sooner). On the balance
 * that slows as it is told (`balance/wheeling`) a walk that closes in a second stood him before his foe, and his punch had no weight.
 * The flatten is not on offer where he lies flat already (`already` not): with no foe left it was worth a hair more to him than getting
 * up, and he lay on.
 */
const GOING = offeredWith({ ...WALKS, arrive: "entering", turned: "sooner" }, { ...FLATTEN_OPTION.defaults, already: "not" });

/**
 * `option-tuned`, the empty-handed Warrior's: the strongest setup the hub's search found for its compute. The shared
 * settings, but a line is worth the life dealt and taken along it (`leaf` tail), a body lying down walked on until it is
 * up and at a strike (`tail` risen); each state worth its lines' mean (`best` 0), aggression 5; 10 runs a search, which
 * play as 50 do. A strike is priced by what followed it whole (`strikeOutcomes`), a walk timed as walks arrived
 * (`walkArrivalTime`), and what the foe does meanwhile, up or down, by the pressure he was measured to put on
 * (`pressure`, `downCost`): each fitted on the data version `data`. He goes facing his way, and comes to his strikes at speed (`GOING`).
 */
const LEAN = deepFreeze({
  ...SHARED,
  chooser: { kind: "tree", leaf: "tail", tail: "risen", carry: .5, keeps: .5, prior: "took", best: 0, runs: 10,
    objective: { kind: "few-terms", aggression: 5, initiative: .3 } },
  predictions: {
    ...SHARED.predictions, strikeOutcomes: "measured", pressure: "independent", downCost: "pressure", walkArrivalTime: "measured",
  },
  options: GOING,
  data: "23c86232",
}) satisfies OptionMindConfig;

/**
 * **The presets something needs a name for**: each body's default (`catalog.ts`) and the drills' Mind. Every other way
 * of setting the Option Mind is its config, as the Mind editor builds it.
 *
 * The drills' Mind (`option-ranked`), the Arena's Reflex: the Option defaults on their priors (`PRIOR_PREDICTIONS`),
 * its options run by their rank (`RANKED_CHOOSER`), nothing priced, searched or drawn. A drill (the table's cells,
 * their opponents, a skill's search) drives a skill fast and the same each time, and no profile decides what its mind
 * does there. The still opponent (`still`) is that Mind with the rise and rest alone (`RISE_AND_REST`): it stands,
 * gets up and never attacks.
 *
 * The bodies' defaults are built on the settings every body shares (`option-standard`), each adding only what was
 * chosen for its situation. The armed Warrior's (`option-walking`) leaves his jog to orders. The empty-handed man's
 * (`option-tuned`) is the hub's search's (`LEAN`). The rat's (`option-aggressive`) presses its attack: each state worth its best
 * line (`best` 1), at aggression 5 and initiative 0.3, so it bites the Warrior more often than it waits.
 */
export const OPTION_PRESETS: Readonly<Record<string, MindPreset>> = deepFreeze({
  "option-ranked": { label: "Reflex", config: RANKED, offered: false },
  still: { label: "Dummy", config: { ...RANKED, options: RISE_AND_REST }, offered: false },
  "option-standard": { label: "Standard", config: SHARED },
  "option-walking": {
    label: "Standard, running only as ordered",
    config: { ...SHARED, options: offeredWith(WALKS, FLATTEN_OPTION.defaults) },
  },
  "option-aggressive": {
    label: "Aggressive (tuned on the rat)",
    config: { ...SHARED, chooser: { ...SHARED.chooser, best: 1, objective: { kind: "few-terms", aggression: 5, initiative: .3 } } },
  },
  "option-tuned": { label: "Planner", config: LEAN },
});

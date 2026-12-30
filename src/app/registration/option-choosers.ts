import { CORRECTED_CHOOSER, RANKED_CHOOSER, TREE_CHOOSER, UNSEARCHED_CHOOSER, VALUED_CHOOSER } from "../../minds/option/choosers/parts.ts";

/**
 * **Every chooser, by its kind** (`ChooserPart`), in the order a picker offers them: a line here
 * registers one.
 */
export const CHOOSERS = {
  valued: VALUED_CHOOSER, tree: TREE_CHOOSER, corrected: CORRECTED_CHOOSER, unsearched: UNSEARCHED_CHOOSER, ranked: RANKED_CHOOSER,
};

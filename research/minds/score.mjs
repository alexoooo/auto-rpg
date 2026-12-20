/**
 * **A predictor's score over the naive one** (`scoreOf`): one number a fit's held-out reading gives
 * (`readValue`, `readWalks` and the rest, `fits.mjs`), so every predictor's are read on one scale.
 */

/**
 * 1 less `model`'s loss over `naive`'s, both summed over the same held-out rows, each the fit's own
 * loss: 0 no better than the naive predictor the fit names, 1 none lost, below 0 worse than naive.
 * None where the naive one lost nothing (or there were no rows).
 */
export const scoreOf = (model, naive) => naive > 0 ? 1 - model / naive : null;

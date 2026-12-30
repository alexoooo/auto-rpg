/**
 * **`preset` with its tree chooser's settings on the kind `kind`, in learning mode** (`learning`): a trainer answers what that
 * chooser asks (`CORRECTED_CHOOSER`, `src/minds/option/choosers/parts.ts`). Or why not, as a refusal.
 */
export const learningChooser = (preset, kind) => kind !== "corrected" ? { refused: `no chooser that learns is called ${kind}: corrected` }
  : preset.chooser?.kind !== "tree" ? { refused: `a ${preset.kind} mind whose chooser is ${preset.chooser?.kind ?? "none"} has no tree's prices to correct` }
  : { ...preset, chooser: { ...preset.chooser, kind, learning: true } };

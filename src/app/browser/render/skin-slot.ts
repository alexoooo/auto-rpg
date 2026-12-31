import type { Clothing } from "../../../game/appearance/garments.ts";
import type { DrawnBody } from "./drawn-body.ts";
import type { Dresser } from "./dress.ts";
import type { SkinOptions, SkinView } from "./skin-view.ts";

/** A body's replaceable skin, including requests whose assets are still loading. */
export interface SkinSlot extends SkinView {
  replace(loading: Promise<Dresser>, options: SkinOptions): Promise<void>;
  /** Draws the body anew in `clothing`: a view has only the meshes its body wears. */
  wear(clothing: Clothing): void;
}

/** The latest request owns the skin. Visibility and clothing also apply while assets are loading. */
export function skinSlot(built: DrawnBody, changed: () => void = () => {}): SkinSlot {
  const state = { view: null as SkinView | null, revision: 0, disposed: false, enabled: true,
    dress: null as Dresser | null, options: null as SkinOptions | null };
  const draw = (): void => {
    if (!state.dress || !state.options) return;
    const view = state.dress(built, state.options);
    view.setEnabled(state.enabled);
    const previous = state.view;
    state.view = view;
    previous?.dispose();
    changed();
  };
  return {
    get meshes() { return state.view?.meshes ?? []; },
    async replace(loading, options) {
      if (state.disposed) {
        await loading.catch(() => {});
        return;
      }
      const revision = ++state.revision;
      state.options = options;
      let dress: Dresser;
      try { dress = await loading; }
      catch (error) {
        if (state.disposed || state.revision !== revision) return;
        throw error;
      }
      if (state.disposed || state.revision !== revision) return;
      state.dress = dress;
      draw();
    },
    setEnabled(enabled) {
      state.enabled = enabled;
      state.view?.setEnabled(enabled);
    },
    wear(clothing) {
      if (!state.options || state.options.clothing === clothing) return;
      state.options = { ...state.options, clothing };
      draw();
    },
    dispose() {
      state.disposed = true;
      state.dress = null;
      state.revision++;
      state.view?.dispose();
      state.view = null;
    },
  };
}

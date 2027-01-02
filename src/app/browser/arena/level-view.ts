/**
 * **The level the Arena shows** (`LevelView`): its room, which the scene builds (`Arena.setLevel`),
 * and its solids' shapes, which the Tactical view draws. Both are replaced as another level is
 * prepared. It also holds the scene's two views (`sceneProfile`): the World's meshes and the
 * Tactical's.
 */
import { LEVELS, type ArenaLevel } from "../../../game/arena/levels.ts";
import { arenaSolids } from "../../../game/arena/solids.ts";
import { sceneProfile } from "../render/scene-profile.ts";
import { solidGeometry, type SolidGeometry } from "../render/solid-geometry.ts";
import type { Arena } from "./scene.ts";

/** What the level's view asks of the page. */
interface LevelHost {
  /** Ends the page: a level that arrives after it is not shown. */
  readonly signal: AbortSignal;
  /** Says that the level could not be prepared. */
  failed(error: unknown): void;
}

/** A level being prepared, or prepared: which, and the promise that it is. */
interface Prepared {
  readonly level: ArenaLevel;
  readonly ready: Promise<void>;
}

export class LevelView {
  /** The level's picker, filled with the game's levels, and its field, which is busy while a level is prepared. */
  readonly picker: HTMLSelectElement;
  /** The scene's views, by name: "world" and "tactical". */
  readonly profile;

  private readonly arena: Arena;
  private readonly host: LevelHost;
  private readonly field: HTMLLabelElement;
  /** The solids' shapes drawn, the level they are of, and what takes them out of the Tactical view. */
  private geometry: SolidGeometry;
  private geometryLevel: ArenaLevel;
  private unregister;
  /** The level asked for last. Undefined before the first, and after one that failed. */
  private stage: Prepared | undefined;

  /** The view of `arena` on `level`, whose shapes are drawn at once; its room waits for `prepare`. */
  constructor(arena: Arena, picker: HTMLSelectElement, level: ArenaLevel, host: LevelHost) {
    this.arena = arena;
    this.host = host;
    this.picker = picker;
    this.field = picker.closest("label")!;
    for (const [value, definition] of Object.entries(LEVELS)) {
      picker.append(Object.assign(document.createElement("option"), { value, textContent: definition.label }));
    }
    picker.value = level;
    this.field.hidden = false;
    this.profile = sceneProfile(arena.scene);
    this.profile.register("world", arena);
    this.geometryLevel = level;
    this.geometry = this.solids(level);
    this.unregister = this.profile.register("tactical", this.geometry);
  }

  /** Builds `next`'s room and its solids' shapes, once: asked again for the level being prepared, it gives the same promise. */
  prepare(next: ArenaLevel): Promise<void> {
    if (this.stage?.level === next) return this.stage.ready;
    this.field.setAttribute("aria-busy", "true");
    const ready = this.arena.setLevel(next).then(() => {
      if (this.host.signal.aborted || this.stage?.ready !== ready || next === this.geometryLevel) return;
      this.unregister();
      this.geometry.dispose();
      this.geometry = this.solids(next);
      this.unregister = this.profile.register("tactical", this.geometry);
      this.geometryLevel = next;
    });
    this.stage = { level: next, ready };
    const settled = () => {
      if (this.stage?.ready === ready) this.field.removeAttribute("aria-busy");
    };
    void ready.then(settled, (error) => {
      if (this.stage?.ready !== ready) return;
      settled();
      this.stage = undefined;
      this.host.failed(error);
    });
    return ready;
  }

  /** `level`'s solids drawn plainly, which open before a fighter as the room does. */
  private solids(level: ArenaLevel): SolidGeometry {
    const geometry = solidGeometry(this.arena.scene, arenaSolids(level));
    this.arena.sight.attach(geometry.material);
    return geometry;
  }

  /** Frees the views and the shapes. */
  dispose(): void {
    this.profile.dispose();
    this.geometry.dispose();
  }
}

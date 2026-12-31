import { airOf, hearTouches, type Air } from "../audio/body-sounds.ts";
import type { SoundCue, SoundPoint } from "../audio/cues.ts";
import type { BuiltBody } from "../../core/bodies/build/build-body.ts";
import type { Clothing } from "../appearance/garments.ts";
import { wornBy } from "../appearance/models.ts";
import { cellKey } from "./map.ts";
import type { DungeonActor, DungeonRun } from "./run.ts";

/**
 * **What a crypt run sounds of**: the touches and the air of every body it has built
 * (`src/game/audio/body-sounds.ts`), where the party sees and nowhere else. A body is heard while the
 * party sees the cell it stands in (`DungeonActor.feet`); a touch of two bodies is the earlier
 * one's. Where the touch itself fell does not say: a touch on a wall lies on the wall's face,
 * which is the edge of a cell nobody sees.
 *
 * A run builds its bodies as the party comes near them (`DungeonRun.wake`), so the listener is
 * made again over the bodies there are whenever there are more, in the step that built them. One
 * made again remembers no touch under way: a segment that is pressing something as it is made
 * sounds once more, if it is still closing on it.
 *
 * This module has no page-only imports, so the Node stand can run it. It
 * only reads: a run with it is the same run.
 */
interface RunHearing {
  /** The air of the bodies the party sees, now (`airOf`). */
  airs(): Air[];
  dispose(): void;
}

/** A built body of the run as its hearing keeps it: its actor's id, its body, what it has on, the actor, and its air (`airOf`). */
interface HeardActor {
  readonly id: string;
  readonly built: BuiltBody;
  readonly wears: Clothing;
  readonly actor: DungeonActor;
  readonly air: () => Air[];
}

/** Hear `run`: `heard` is given the cue of each touch of a body the party sees. */
export function hearRun(run: DungeonRun, heard: (cue: SoundCue) => void): RunHearing {
  const seen = (point: SoundPoint): boolean => run.visible.has(cellKey(run.map, point));
  let bodies: HeardActor[] = [];
  let touches: { dispose(): void } | null = null;
  const listen = (): void => {
    let built = 0;
    for (const actor of run.actors) if (actor.fighter) built++;
    if (built === bodies.length) return;
    touches?.dispose();
    bodies = run.actors.flatMap((actor, k): HeardActor[] => {
      if (!actor.fighter) return [];
      const heard = { id: actor.id, built: actor.fighter.built, wears: wornBy(actor.character.config.character, k) };
      return [{ ...heard, actor, air: airOf(heard) }];
    });
    touches = hearTouches(run.world, bodies, (cue, touch) => { if (seen(touch.of.body.actor.feet())) heard(cue); });
  };
  listen();
  // After the run's planning, which builds: a body is heard from the step it is built in.
  const listening = run.world.beforeStep(listen);
  return {
    airs: () => bodies.flatMap(({ actor, air }) => seen(actor.feet()) ? air() : []),
    dispose() {
      listening.dispose();
      touches?.dispose();
      touches = null;
      bodies = [];
    },
  };
}

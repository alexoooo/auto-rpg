import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Clothing } from "../../../game/appearance/garments.ts";
import type { ViewMode } from "../../../game/appearance/view.ts";
import { bodyBetween, posePuppet, type Between } from "../worker/client.ts";
import { drawBody, drawCarried, type BodyShapes } from "./body-shapes.ts";
import type { ContactShade } from "./contact-shade.ts";
import type { Dresser } from "./dress.ts";
import type { LifeBars } from "./life-bars.ts";
import { puppetBody, type Puppet } from "./puppet.ts";
import type { SkinView } from "./skin-view.ts";
import { handsOf } from "./strike-hands.ts";

/** What a screen's fighters share: its scene, the shade under them and their life bars, all the screen's to free. */
export interface FighterStage {
  readonly scene: Scene;
  readonly shade: ContactShade;
  readonly bars: LifeBars;
}

/** What one fighter is drawn from. */
interface FighterDrawing {
  readonly spec: BodySpec;
  /** Its body's segments as its world built them, by name, in order. */
  readonly segments: readonly string[];
  /** Where it is in a frame (`WorldLink.offsets`), and the newest frame, which it is first posed by. */
  readonly offset: number;
  readonly newest: Float64Array;
  readonly dress: Dresser;
  readonly wears: Clothing;
  /** Its bar's colour, and its plain shapes' for the Tactical view; a screen without that view gives none. */
  readonly colour: string;
  readonly tint?: string;
  /** What its bar shows where that is not its life as posed. */
  readonly life?: () => number;
}

/**
 * **A fighter drawn**, on whichever screen it is: a puppet of its body, its skin for the World view, its plain shapes for the
 * Tactical one, what it holds, the shade under it and its life bar. It is posed between the frames its world's worker sends.
 */
export class DrawnFighter {
  readonly puppet: Puppet;
  readonly offset: number;
  /** Its centre as last posed, world, m; its life there, 0 to 1; and whether it is out of the fight. */
  readonly centre = new Vector3();
  life = 1;
  out = false;
  readonly skin: SkinView;
  /** Its plain shapes, and what it holds as plain as they are. */
  readonly shapes: BodyShapes | null;
  /** What it holds as the World view shows it. */
  readonly carried: BodyShapes;

  constructor({ scene, shade, bars }: FighterStage, drawing: FighterDrawing) {
    const { spec, segments, offset, newest, dress, wears, colour, tint, life } = drawing;
    const puppet = this.puppet = puppetBody(spec, scene);
    if ([...puppet.segments.keys()].join() !== segments.join()) {
      puppet.dispose();
      throw new Error(`the page draws ${spec.model} with other segments than its world built`);
    }
    this.offset = offset;
    this.pose({ from: newest, to: newest, share: 1 });
    this.skin = dress(puppet, { clothing: wears, closure: handsOf(puppet.configurations.state).closure });
    shade.add(puppet, this.skin.meshes);
    this.shapes = tint === undefined ? null : drawBody(puppet, scene, Color3.FromHexString(tint));
    this.carried = drawCarried(puppet, scene);
    bars.add({ puppet, centre: this.centre, colour, life: life ?? (() => this.out ? 0 : this.life) });
  }

  /** All that is drawn of it. */
  get meshes(): readonly Mesh[] {
    return [...this.skin.meshes, ...this.carried.meshes, ...this.shapes?.meshes ?? []];
  }

  /** Poses it between `at`'s two frames, and reads its life there. */
  pose(at: Between): void {
    posePuppet(this.puppet, this.offset, at);
    const { life, out } = bodyBetween(this.offset, at, this.centre);
    this.life = life;
    this.out = out;
  }

  /** Shows its skin and what it holds in the World view, and its plain shapes in the Tactical one. */
  show(view: ViewMode): void {
    this.skin.setEnabled(view === "world");
    for (const mesh of this.carried.meshes) mesh.setEnabled(view === "world");
    for (const mesh of this.shapes?.meshes ?? []) mesh.setEnabled(view === "tactical");
  }

  dispose(): void {
    this.skin.dispose();
    this.carried.dispose();
    this.shapes?.dispose();
    this.puppet.dispose();
  }
}

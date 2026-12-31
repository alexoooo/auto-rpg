/**
 * **The bodies of a bout as the Arena draws them** (`BoutCast`): a puppet of each body its world's
 * worker built, with its skin for the World view, its plain shapes for the Tactical view and what
 * it holds, posed between the frames the worker sends.
 */
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { Clothing } from "../../../game/appearance/garments.ts";
import type { ViewMode } from "../../../game/appearance/view.ts";
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";
import type { DuelCard } from "../../worker/duel-stage.ts";
import { DrawnFighter } from "../render/drawn-fighter.ts";
import type { Dresser } from "../render/dress.ts";
import { cameraSubject } from "../render/orbit-camera.ts";
import { LIFE_BAR, LifeBars } from "../render/life-bars.ts";
import type { Between, WorldLink } from "../worker/client.ts";
import type { ArenaSubjects } from "./camera.ts";
import { ContactShade } from "../render/contact-shade.ts";
import { sideHighlights } from "./side-highlights.ts";
import { ARENA_SIDES } from "./sides.ts";

/** A side's fighter drawn: its body, its head, and what the camera follows of it. */
interface CastFighter {
  readonly body: DrawnFighter;
  readonly head: TransformNode | null;
  readonly subject: ArenaSubjects[Side];
}

export class BoutCast {
  /** Each side's fighter of the bout drawn. */
  readonly fighters = new Map<Side, CastFighter>();
  /** Every body drawn, in the order of the world's roster. */
  bodies: DrawnFighter[] = [];
  /** What the camera follows: null while no bout is drawn. */
  subjects: ArenaSubjects | null = null;

  private readonly scene: Scene;
  private readonly bars: LifeBars;
  private readonly shade: ContactShade;
  private readonly shadows: ShadowGenerator;
  /** Each side's outline in its colour. */
  private readonly highlights;
  constructor(scene: Scene, shadows: ShadowGenerator) {
    this.scene = scene;
    this.bars = new LifeBars(scene, LIFE_BAR.duel);
    this.shade = new ContactShade(scene);
    this.shadows = shadows;
    this.highlights = sideHighlights(scene);
  }

  /**
   * Draws each body of `link`'s world as its worker built it, at the world as it stands before
   * the first step: `specs` are the bodies', `dress` gives each side's skin and `wears` its clothing.
   */
  draw(link: WorldLink<DuelCard>, specs: Readonly<Record<Side, BodySpec>>, dress: ReadonlyMap<Side, Dresser>,
    wears: Readonly<Record<Side, Clothing>>): void {
    const stage = { scene: this.scene, shade: this.shade, bars: this.bars };
    link.roster.forEach(({ segments, card: { side } }, k) => {
      const { colour } = ARENA_SIDES[side];
      const body = new DrawnFighter(stage, { spec: specs[side], segments, offset: link.offsets[k]!, newest: link.newest,
        dress: dress.get(side)!, wears: wears[side], colour, tint: colour });
      this.bodies.push(body);
      this.highlights.add(side, [...body.skin.meshes, ...body.shapes!.meshes, ...body.carried.meshes]);
      const head = body.puppet.segments.get("head")?.node ?? null;
      this.fighters.set(side, { body, head, subject: cameraSubject(body.puppet, body.centre) });
      for (const mesh of body.carried.meshes) this.shadows.addShadowCaster(mesh);
    });
    this.subjects = { left: this.fighters.get("left")!.subject, right: this.fighters.get("right")!.subject };
  }

  /** Shows the skins in the World view and the plain shapes in the Tactical one. What shows casts the shadows. */
  show(view: ViewMode): void {
    for (const body of this.bodies) {
      const { skin, shapes } = body;
      body.show(view);
      for (const mesh of [...skin.meshes, ...shapes!.meshes]) this.shadows.removeShadowCaster(mesh);
      for (const mesh of (view === "world" ? skin : shapes!).meshes) this.shadows.addShadowCaster(mesh);
    }
  }

  /** Poses every body between `at`'s frames, and reads its life there. */
  pose(at: Between): void {
    for (const body of this.bodies) body.pose(at);
  }

  /** Frees what was drawn of the bout. */
  clear(): void {
    this.bars.clear();
    this.shade.clear();
    this.highlights.clear();
    for (const body of this.bodies) {
      for (const mesh of body.meshes) this.shadows.removeShadowCaster(mesh);
      body.dispose();
    }
    this.fighters.clear();
    this.bodies = [];
    this.subjects = null;
  }

  /** Frees the outlines. Called once, after the last bout is cleared. */
  dispose(): void {
    this.bars.dispose();
    this.shade.dispose();
    this.highlights.dispose();
  }
}

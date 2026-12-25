/**
 * **The bodies of a bout as the Arena draws them** (`BoutCast`): a puppet of each body its world's
 * worker built, with its skin for the World view, its plain shapes for the Tactical view and what
 * it holds, posed between the frames the worker sends.
 */
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { BodySpec } from "../../../core/bodies/spec/body.ts";
import type { ViewMode } from "../../../game/appearance/view.ts";
import type { ArenaSeat as Side } from "../../../game/arena/seat.ts";
import type { DuelCard } from "../../worker/duel-stage.ts";
import { drawBody, drawCarried, type BodyShapes } from "../render/body-shapes.ts";
import type { Dresser } from "../render/dress.ts";
import { cameraSubject } from "../render/orbit-camera.ts";
import { LIFE_BAR, LifeBars } from "../render/life-bars.ts";
import { puppetBody, type Puppet } from "../render/puppet.ts";
import type { SkinView } from "../render/skin-view.ts";
import { handsOf } from "../render/strike-hands.ts";
import { bodyBetween, posePuppet, type Between, type WorldLink } from "../worker/client.ts";
import type { ArenaSubjects } from "./camera.ts";
import { ContactShade } from "../render/contact-shade.ts";
import { sideHighlights } from "./side-highlights.ts";
import { ARENA_SIDES } from "./sides.ts";

/** A body drawn: its puppet, where it is in a frame, and its centre and life as last posed. */
export interface DrawnBody {
  readonly puppet: Puppet;
  readonly offset: number;
  readonly centre: Vector3;
  life: number;
  out: boolean;
}

/** A side's fighter drawn: its body, its skin and its shapes, its head, and what the camera follows of it. */
interface DrawnFighter {
  readonly body: DrawnBody;
  readonly skin: SkinView;
  readonly shapes: BodyShapes;
  readonly head: TransformNode | null;
  readonly subject: ArenaSubjects[Side];
}

export class BoutCast {
  /** Each side's fighter of the bout drawn. */
  readonly fighters = new Map<Side, DrawnFighter>();
  /** Every body drawn, in the order of the world's roster. */
  bodies: DrawnBody[] = [];
  /** What the camera follows: null while no bout is drawn. */
  subjects: ArenaSubjects | null = null;

  private readonly scene: Scene;
  private readonly bars: LifeBars;
  private readonly shade: ContactShade;
  private readonly shadows: ShadowGenerator;
  /** Each side's outline in its colour. */
  private readonly highlights;
  /** What was drawn of the bout, to free with it: each skin, each body's shapes and what each holds. */
  private drawn: (SkinView | BodyShapes)[] = [];
  private puppets: Puppet[] = [];

  constructor(scene: Scene, shadows: ShadowGenerator) {
    this.scene = scene;
    this.bars = new LifeBars(scene, LIFE_BAR.duel);
    this.shade = new ContactShade(scene);
    this.shadows = shadows;
    this.highlights = sideHighlights(scene);
  }

  /**
   * Draws each body of `link`'s world as its worker built it, at the world as it stands before
   * the first step: `specs` are the bodies' and `dress` gives each side's skin.
   */
  draw(link: WorldLink<DuelCard>, specs: Readonly<Record<Side, BodySpec>>, dress: ReadonlyMap<Side, Dresser>): void {
    const still = { from: link.newest, to: link.newest, share: 1 };
    link.roster.forEach(({ id, segments, card: { side } }, k) => {
      const puppet = puppetBody(specs[side], this.scene);
      this.puppets.push(puppet);
      const built = segments.join() === [...puppet.segments.keys()].join();
      if (!built) throw new Error(`the page draws ${id} with other segments than its world built`);
      const body: DrawnBody = { puppet, offset: link.offsets[k]!, centre: new Vector3(), life: 1, out: false };
      this.bars.add({ puppet, centre: body.centre, colour: ARENA_SIDES[side].colour, life: () => body.out ? 0 : body.life });
      this.bodies.push(body);
      posePuppet(puppet, body.offset, still);
      bodyBetween(body.offset, still, body.centre);
      const hands = handsOf(puppet.configurations.state);
      const skin = dress.get(side)!(puppet, { clothing: { boots: true, armour: true }, closure: hands.closure });
      this.shade.add(puppet, skin.meshes);
      const shapes = drawBody(puppet, this.scene, Color3.FromHexString(ARENA_SIDES[side].colour));
      const carried = drawCarried(puppet, this.scene);
      this.highlights.add(side, [...skin.meshes, ...shapes.meshes, ...carried.meshes]);
      const head = puppet.segments.get("head")?.node ?? null;
      this.fighters.set(side, { body, skin, shapes, head, subject: cameraSubject(puppet, body.centre) });
      for (const mesh of carried.meshes) this.shadows.addShadowCaster(mesh);
      this.drawn.push(skin, shapes, carried);
    });
    this.subjects = { left: this.fighters.get("left")!.subject, right: this.fighters.get("right")!.subject };
  }

  /** Shows the skins in the World view and the plain shapes in the Tactical one. What shows casts the shadows. */
  show(view: ViewMode): void {
    for (const { skin, shapes } of this.fighters.values()) {
      skin.setEnabled(view === "world");
      for (const mesh of shapes.meshes) mesh.setEnabled(view === "tactical");
      for (const mesh of [...skin.meshes, ...shapes.meshes]) this.shadows.removeShadowCaster(mesh);
      for (const mesh of (view === "world" ? skin : shapes).meshes) this.shadows.addShadowCaster(mesh);
    }
  }

  /** Poses every body between `at`'s frames, and reads its life there. */
  pose(at: Between): void {
    for (const body of this.bodies) {
      posePuppet(body.puppet, body.offset, at);
      const { life, out } = bodyBetween(body.offset, at, body.centre);
      body.life = life;
      body.out = out;
    }
  }

  /** Frees what was drawn of the bout. */
  clear(): void {
    this.bars.clear();
    this.shade.clear();
    this.highlights.clear();
    for (const drawing of this.drawn) {
      for (const mesh of drawing.meshes) this.shadows.removeShadowCaster(mesh);
      drawing.dispose();
    }
    for (const puppet of this.puppets) puppet.dispose();
    this.drawn = [];
    this.puppets = [];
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

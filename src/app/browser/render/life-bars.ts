import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { localShapeBounds } from "../../../core/bodies/spec/shape-bounds.ts";
import type { DrawnSegment } from "./drawn-body.ts";
import type { Puppet } from "./puppet.ts";

interface Fighter {
  readonly puppet: Puppet;
  readonly centre: Vector3;
  readonly colour: string;
  /** Remaining share of life, or zero for a defeated or unseen body. */
  life(): number;
}

/** A bar's width and height on a stage of `SIZED_STAGE`, px, and the least share of them a smaller stage has. */
interface BarSize {
  readonly width: number;
  readonly height: number;
  readonly least: number;
}

/** The stage a bar is sized for, px: bodies are drawn larger on a larger one and smaller on a phone's, and the bar with them. */
const SIZED_STAGE = Object.freeze({ width: 1280, height: 720 });

/**
 * A bar's size by how many bodies share the screen, set by eye: two fighters filling it, each a
 * little narrower than its bar, or many small ones.
 */
export const LIFE_BAR = Object.freeze({
  duel: Object.freeze({ width: 160, height: 16, least: .5 }),
  crowd: Object.freeze({ width: 50, height: 6, least: .72 }),
}) satisfies Record<string, BarSize>;

/**
 * How a bar keeps still under a moving body, set by eye. `sway` is how far the body's centre goes
 * from the bar's place on the floor before it takes the place along, m. `settle` is how long the
 * bar takes to rise again after a foot nearer the camera has pushed it down, s: longer than a
 * step, so the feet taking turns do not move it. `gap` is what it keeps under the lowest part,
 * `apart` between two bars and `edge` over the stage's foot, px.
 */
const STEADY = Object.freeze({ sway: .12, settle: 3, gap: 8, apart: 3, edge: 12 });

/** A bar's width and height on `stage`, px. */
function sizeOn(stage: { readonly width: number; readonly height: number }, size: BarSize): { width: number; height: number } {
  const share = Math.max(size.least, Math.min(stage.width / SIZED_STAGE.width, stage.height / SIZED_STAGE.height));
  return { width: size.width * share, height: size.height * share };
}

/** The room a bar takes under a body on `stage`, px. */
export const barRoom = (stage: { readonly width: number; readonly height: number }, size: BarSize): number =>
  STEADY.gap + sizeOn(stage, size).height + STEADY.edge;

interface Bar {
  readonly fighter: Fighter;
  readonly track: HTMLElement;
  readonly fill: HTMLElement;
  /** Each segment, with the corners of its shape's bounds in its frame. */
  readonly parts: readonly { readonly segment: DrawnSegment; readonly corners: readonly Vector3[] }[];
  /** The place on the floor the bar stands by, which the body's centre drags along: null until first drawn. */
  place: Vector3 | null;
  /** How far under its place the bar is, px. */
  drop: number;
  x: number;
  y: number;
}

/** The corners of the bounds of `segment`'s shape, in its own frame. */
function cornersOf({ spec }: DrawnSegment): Vector3[] {
  const { min, max } = localShapeBounds(spec, spec.shape);
  return [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((y) => [min[2], max[2]].map((z) => new Vector3(x, y, z))));
}

/** Moves `place` towards `to` until it is no farther than `leash` from it. */
function drag(place: Vector3, to: Vector3, leash: number): void {
  const away = Vector3.Distance(place, to);
  if (away > leash) Vector3.LerpToRef(place, to, 1 - leash / away, place);
}

/** Screen-space bars under the posed bodies. Project after the camera moves, even while paused. */
export class LifeBars {
  private readonly scene: Scene;
  private readonly size: BarSize;
  private readonly canvas: HTMLCanvasElement;
  private readonly observer;
  private readonly bars: Bar[] = [];
  private readonly placed: Bar[] = [];
  private readonly point = new Vector3();
  private readonly corner = new Vector3();
  private readonly under = new Vector3();

  constructor(scene: Scene, size: BarSize) {
    this.scene = scene;
    this.size = size;
    this.canvas = scene.getEngine().getRenderingCanvas()!;
    this.observer = scene.onAfterRenderObservable.add(() => this.draw());
  }

  add(fighter: Fighter): void {
    const track = document.createElement("div");
    const fill = document.createElement("span");
    track.className = "unit-life";
    track.hidden = true;
    track.setAttribute("aria-hidden", "true");
    fill.style.backgroundColor = fighter.colour;
    track.append(fill);
    this.canvas.after(track);
    const parts = [...fighter.puppet.segments.values()].map((segment) => ({ segment, corners: cornersOf(segment) }));
    this.bars.push({ fighter, track, fill, parts, place: null, drop: 0, x: 0, y: 0 });
  }

  private draw(): void {
    const camera = this.scene.activeCamera;
    if (!camera || !this.bars.length) return;
    const { gap, apart } = STEADY;
    const rect = this.canvas.getBoundingClientRect();
    const { width, height } = sizeOn(rect, this.size);
    const viewport = camera.viewport.toGlobal(rect.width, rect.height);
    const transform = this.scene.getTransformMatrix();
    const risen = Math.exp(-this.scene.getEngine().getDeltaTime() / 1000 / STEADY.settle);
    const point = this.point;
    const project = (at: Vector3) => Vector3.ProjectToRef(at, Matrix.IdentityReadOnly, transform, viewport, point);
    this.placed.length = 0;
    for (const bar of this.bars) {
      const { fighter, track, fill } = bar;
      const life = fighter.life();
      project(fighter.centre);
      track.hidden = life <= 0 || point.z < 0 || point.z > 1 || point.x < 0 || point.x > rect.width || point.y < 0 || point.y > rect.height;
      if (track.hidden) continue;
      // The body's lowest height in the world, and its lowest point on the screen.
      let floor = fighter.centre.y;
      let bottom = point.y;
      for (const { segment, corners } of bar.parts) {
        if (!segment.attached) continue;
        const pose = segment.node.getWorldMatrix();
        for (const local of corners) {
          Vector3.TransformCoordinatesToRef(local, pose, this.corner);
          floor = Math.min(floor, this.corner.y);
          project(this.corner);
          if (point.z >= 0 && point.z <= 1) bottom = Math.max(bottom, point.y);
        }
      }
      this.under.set(fighter.centre.x, floor, fighter.centre.z);
      bar.place ??= this.under.clone();
      drag(bar.place, this.under, STEADY.sway);
      project(bar.place);
      // A part lower on the screen pushes the bar down at once, so the bar never covers it; the bar rises again slowly.
      bar.drop = Math.max(bottom - point.y, bar.drop * risen);
      bar.x = rect.left + point.x;
      bar.y = rect.top + point.y + bar.drop + gap;
      this.placed.push(bar);
      fill.style.transform = `scaleX(${life})`;
    }
    // Place the highest bars first so that close fighters keep separate, readable bars.
    this.placed.sort((a, b) => a.y - b.y);
    this.slideApart(width + STEADY.apart, height + STEADY.apart);
    for (const [i, bar] of this.placed.entries()) {
      for (let j = 0; j < i; j++) {
        const other = this.placed[j]!;
        if (Math.abs(other.x - bar.x) < width) bar.y = Math.max(bar.y, other.y + height + apart);
      }
      // A body whose feet are under the page's edge still shows its bar.
      const y = Math.min(bar.y, rect.bottom - height - apart);
      bar.track.style.width = `${width}px`;
      bar.track.style.height = `${height}px`;
      bar.track.style.transform = `translate(${bar.x.toFixed(2)}px, ${y.toFixed(2)}px) translateX(-50%)`;
    }
  }

  /**
   * Slides two bars that would overlap to either side, `across` px between their middles, where a
   * quarter of that each is enough; bars nearer than that are left to stand one under the other.
   * The slide fades out as one bar goes from `down` px under the other to twice that, so no bar jumps.
   */
  private slideApart(across: number, down: number): void {
    for (const [i, bar] of this.placed.entries()) {
      for (let j = 0; j < i; j++) {
        const other = this.placed[j]!;
        const over = across - Math.abs(bar.x - other.x);
        const level = Math.min(1, 2 - (bar.y - other.y) / down);
        if (over <= 0 || over > across / 2 || level <= 0) continue;
        const slide = Math.sign(bar.x - other.x) * over * level / 2;
        bar.x += slide;
        other.x -= slide;
      }
    }
  }

  clear(): void {
    for (const bar of this.bars) bar.track.remove();
    this.bars.length = 0;
    this.placed.length = 0;
  }

  dispose(): void {
    this.scene.onAfterRenderObservable.remove(this.observer);
    this.clear();
  }
}

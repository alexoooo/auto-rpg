import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Puppet } from "./puppet.ts";

interface Fighter {
  readonly puppet: Puppet;
  readonly centre: Vector3;
  readonly colour: string;
  /** Remaining share of life, or zero for a defeated or unseen body. */
  life(): number;
}

interface Bar {
  readonly fighter: Fighter;
  readonly track: HTMLElement;
  readonly fill: HTMLElement;
  x: number;
  y: number;
}

/** Screen-space bars under the posed bodies. Project after the camera moves, even while paused. */
export class LifeBars {
  private readonly scene: Scene;
  private readonly canvas: HTMLCanvasElement;
  private readonly observer;
  private readonly bars: Bar[] = [];
  private readonly placed: Bar[] = [];
  private readonly point = new Vector3();

  constructor(scene: Scene) {
    this.scene = scene;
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
    this.bars.push({ fighter, track, fill, x: 0, y: 0 });
  }

  private draw(): void {
    const camera = this.scene.activeCamera;
    if (!camera || !this.bars.length) return;
    const rect = this.canvas.getBoundingClientRect();
    const viewport = camera.viewport.toGlobal(rect.width, rect.height);
    const transform = this.scene.getTransformMatrix();
    const point = this.point;
    const project = (at: Vector3) => Vector3.ProjectToRef(at, Matrix.IdentityReadOnly, transform, viewport, point);
    this.placed.length = 0;
    for (const bar of this.bars) {
      const { fighter, track, fill } = bar;
      const life = fighter.life();
      project(fighter.centre);
      track.hidden = life <= 0 || point.z < 0 || point.z > 1 || point.x < 0 || point.x > rect.width;
      if (track.hidden) continue;
      bar.x = Math.round(rect.left + point.x);
      let bottom = point.y;
      for (const segment of fighter.puppet.segments.values()) {
        if (!segment.attached) continue;
        project(segment.node.position);
        if (point.z >= 0 && point.z <= 1) bottom = Math.max(bottom, point.y);
      }
      bar.y = Math.round(rect.top + bottom + 9);
      this.placed.push(bar);
      fill.style.transform = `scaleX(${life})`;
    }
    // Place the highest bars first so that close fighters keep separate, readable bars.
    this.placed.sort((a, b) => a.y - b.y);
    for (const [i, bar] of this.placed.entries()) {
      for (let j = 0; j < i; j++) {
        const other = this.placed[j]!;
        if (Math.abs(other.x - bar.x) < 52) bar.y = Math.max(bar.y, other.y + 9);
      }
      bar.track.style.transform = `translate(${bar.x}px, ${bar.y}px) translateX(-50%)`;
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

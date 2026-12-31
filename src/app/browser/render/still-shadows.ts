import type { Engine } from "@babylonjs/core/Engines/engine.js";
import type { WebGLRenderTargetWrapper } from "@babylonjs/core/Engines/WebGL/webGLRenderTargetWrapper.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import type { IShadowLight } from "@babylonjs/core/Lights/shadowLight.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";

/** What throws a light's shadows (`StillShadows`). */
interface Casters {
  /** What never moves. One of them may be hidden or shown. */
  readonly still: readonly AbstractMesh[];
  /** What does, on side `face` of the light's map. */
  readonly moving: (face: number) => AbstractMesh[];
}

/** How a light's shadows are drawn (`StillShadows`). */
interface ShadowTerms {
  /** The map's side, px. */
  readonly size: number;
  readonly bias: number;
  readonly normalBias: number;
}

/**
 * **A light's shadows, those of what stands still drawn once.** A shadow map is the scene drawn again from its light, and most of a scene
 * is stone. The stone's is drawn into a map of its own when the light has moved or a piece was hidden (`refresh`), and each frame's map
 * begins as a copy of that, with only what moves drawn over it. A side of the map with nothing moving on it is left as it stands.
 */
export class StillShadows {
  private readonly light: IShadowLight;
  private readonly casters: Casters;
  private terms: ShadowTerms;
  /** The stone's map, and the one the light is read by. A light's own map is the last made for it, so the stone's is made first. */
  private kept: ShadowGenerator;
  private live: ShadowGenerator;
  private drawn = "";
  /** The sides of the light's map that hold the stone and nothing else. */
  private readonly bare = new Set<number>();

  constructor(light: IShadowLight, casters: Casters, terms: ShadowTerms) {
    this.light = light;
    this.casters = casters;
    this.terms = terms;
    this.kept = this.make();
    this.live = this.make();
    this.join();
  }

  /** Makes the maps again, `size` px a side. */
  resize(size: number): void {
    if (size === this.terms.size) return;
    this.dispose();
    this.terms = { ...this.terms, size };
    this.kept = this.make();
    this.live = this.make();
    this.join();
  }

  /** Draws the stone's map where it is out of date: before each frame, once the light stands where it will. */
  refresh(): void {
    const { x, y, z } = this.light.position;
    const now = `${x},${y},${z}:${this.casters.still.map(mesh => Number(mesh.isVisible && mesh.isEnabled())).join("")}`;
    if (now === this.drawn) return;
    const map = this.kept.getShadowMap()!;
    map.render();
    this.bare.clear();
    // Until every shader is made some of it is missing, and it is drawn again.
    if (map.isReadyForRendering()) this.drawn = now;
  }

  dispose(): void {
    this.live.dispose();
    this.kept.dispose();
    this.drawn = "";
    this.bare.clear();
  }

  private make(): ShadowGenerator {
    // One channel of each pixel is all that is read: the map is made with no other.
    const generator = new ShadowGenerator(this.terms.size, this.light, false, null, true);
    generator.usePercentageCloserFiltering = true;
    generator.bias = this.terms.bias;
    generator.normalBias = this.terms.normalBias;
    return generator;
  }

  private join(): void {
    this.kept.getShadowMap()!.renderList = [...this.casters.still];
    const map = this.live.getShadowMap()!;
    // What this lists is never drawn, but a light whose map lists nothing is taken to throw no shadow.
    map.renderList = [...this.casters.still];
    let side = 0;
    let moving: AbstractMesh[] = [];
    // Asked for just before the side is cleared.
    map.getCustomRenderList = (face) => {
      side = face;
      return moving = this.casters.moving(face);
    };
    // In place of the generator's own clearing: what the side begins as.
    map.onClearObservable.clear();
    map.onClearObservable.add(engine => {
      if (moving.length === 0 && this.bare.has(side)) return;
      this.copy(engine as Engine, side);
      if (moving.length === 0) this.bare.add(side);
      else this.bare.delete(side);
    });
  }

  /** Copies side `face` of the stone's map to the light's, which is bound. */
  private copy(engine: Engine, face: number): void {
    const from = this.kept.getShadowMap()!.renderTarget as WebGLRenderTargetWrapper;
    const to = this.live.getShadowMap()!.renderTarget as WebGLRenderTargetWrapper;
    const gl = engine._gl;
    const { size } = this.terms;
    // Binding a cube's side is what makes it the one that is read or written.
    engine.bindFramebuffer(from, face, size, size, true);
    engine.bindFramebuffer(to, face, size, size, true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from._framebuffer);
    // A cube's distances are read from its colour, and any other map's from its depth.
    const read = gl.DEPTH_BUFFER_BIT | (this.light.needCube() ? gl.COLOR_BUFFER_BIT : 0);
    gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, read, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, to._framebuffer);
  }
}

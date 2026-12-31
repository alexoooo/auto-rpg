import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import "@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js";
import "@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { DamageCue } from "../../worker/damage-cues.ts";

/** The most drops there are at once: a new one takes the place of the oldest. */
const DROPS = 700;
const GRAVITY = 9.81;
/** A drop lies this high over the floor, m, and stays for this long after it lands, s, fading over the last part of it. */
const FLOOR = .012;
const LIES_SECONDS = 7;
const DRIES_SECONDS = 2.5;
/** The least radius a drop is drawn with, CSS pixels, so that blood is seen from far off. */
const MIN_RADIUS_PIXELS = 1.3;
/** How much wider a drop is once it has landed. */
const SPLASH = 1.7;

/**
 * How a wound throws drops, set by eye: the fewest it throws, how many more for each HP and the most; over how long, s; how fast,
 * m/s; and their radius, m.
 */
interface Throw {
  readonly fewest: number;
  readonly perLife: number;
  readonly most: number;
  readonly seconds: number;
  readonly slowest: number;
  readonly fastest: number;
  readonly smallest: number;
  readonly largest: number;
}
/** A stab squirts one thin stream, strongest at first. */
const JET: Throw = Object.freeze({
  fewest: 20, perLife: 60, most: 70, seconds: .3, slowest: 1.3, fastest: 3.3, smallest: .004, largest: .009,
});
/** A cut throws all its drops at once in a flat fan. */
const FAN: Throw = Object.freeze({
  fewest: 16, perLife: 130, most: 60, seconds: .03, slowest: .8, fastest: 3.8, smallest: .003, largest: .013,
});
/** How far a jet's drops stray from its middle, how far it rises over straight out, and how far a fan's drops leave its plane. */
const JET_STRAY = .05;
const JET_RISE = .45;
const FAN_STRAY = .13;
/** A fan opens this far to either side of straight out, rad, and leans the way the blade went by this much of it. */
const FAN_OPENS = 1.15;
const FAN_LEANS = .35;

/**
 * What a wound throws, set by eye: its colour, linear; how many times as many drops as blood; how much more they stray, a share of
 * their speed; and how long the way is that a drop in the air is drawn along, s.
 */
interface Matter {
  readonly colour: readonly [number, number, number];
  readonly share: number;
  readonly stray: number;
  readonly streak: number;
}
const BLOOD: Matter = Object.freeze({ colour: [.2, .003, .004] as const, share: 1, stray: 0, streak: .026 });
/** What does not bleed is chipped: hard bits that scatter. */
const CHIPS: Matter = Object.freeze({ colour: [.5, .42, .29] as const, share: .4, stray: .3, streak: .004 });
const matterOf = ({ substance }: DamageCue): Matter => substance === "flesh" ? BLOOD : CHIPS;

Effect.ShadersStore.woundDropVertexShader = `precision highp float;
attribute vec3 position; attribute vec2 uv; attribute vec4 dropColour;
#include<instancesDeclaration>
uniform mat4 viewProjection; varying vec2 dropUv; varying vec4 colour;
void main(){
  #include<instancesVertex>
  dropUv=uv*2.0-1.0;colour=dropColour;gl_Position=viewProjection*finalWorld*vec4(position,1.0);
}`;
/** A round wet drop, lighter on one side. The post pipeline grades linear colour; without it the drop is drawn as shown. */
Effect.ShadersStore.woundDropFragmentShader = `precision highp float;
varying vec2 dropUv; varying vec4 colour; uniform float graded;
void main(){
  float edge=length(dropUv);
  if(edge>1.0)discard;
  float shine=pow(max(0.0,1.0-length(dropUv-vec2(-.3,.35))/.75),2.0);
  vec3 lit=colour.rgb*(.55+.45*(1.0-edge))+shine*(.03+.6*colour.rgb);
  gl_FragColor=vec4(mix(pow(lit,vec3(1.0/2.2)),lit,graded),colour.a*(1.0-smoothstep(.75,1.0,edge)));
}`;

/** A drop thrown: when and where from, how fast, its radius and matter, and when it lands. */
interface Drop {
  readonly from: Vector3;
  readonly velocity: Vector3;
  readonly radius: number;
  readonly matter: Matter;
  readonly born: number;
  readonly lands: number;
}

const between = (low: number, high: number): number => low + (high - low) * Math.random();

/** A stray of up to `most` along each axis. */
const astray = (most: number): Vector3 => new Vector3(between(-most, most), between(-most, most), between(-most, most));

/** The way the blade went along the wounded surface, or level along it where it went straight in. */
function along(out: Vector3, motion: Vector3): Vector3 {
  const way = motion.subtract(out.scale(Vector3.Dot(motion, out)));
  if (way.length() > .3) return way.normalize();
  const level = Vector3.Cross(Vector3.UpReadOnly, out);
  return level.length() > .1 ? level.normalize() : new Vector3(1, 0, 0);
}

/** What wounds throw (`woundSpray`). */
export interface WoundSpray {
  /** Throws what `cue` draws from its body, its first drops even for a graze where it is `fresh`. A blunt blow draws nothing. */
  add(cue: DamageCue, fresh: boolean): void;
  /** Shows the drops as they are at `time`, s; `pixelAt` gives how many metres a screen pixel covers at a point. */
  update(time: number, pixelAt: (point: Vector3) => number): void;
  clear(): void;
  dispose(): void;
}

/**
 * **The blood of a stab and of a cut**, or the chips of a body of bone: a stab squirts, a cut spatters, and the drops lie where they
 * fall on the floor, at y 0, for a while. Each drop's place is read from the time shown, so a held fight holds its blood too.
 */
export function woundSpray(scene: Scene): WoundSpray {
  const mesh = CreatePlane("wound drops", { size: 2 }, scene);
  const material = new ShaderMaterial("wound drops", scene, { vertex: "woundDrop", fragment: "woundDrop" }, {
    attributes: ["position", "uv", "dropColour"], uniforms: ["world", "viewProjection", "graded"], needAlphaBlending: true,
  });
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  // The silhouettes round the fighters are drawn by the stencil, which a drop leaves as it was.
  material.stencil.enabled = true;
  material.stencil.mask = 0;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  const places = new Float32Array(16 * DROPS);
  const colours = new Float32Array(4 * DROPS);
  mesh.thinInstanceSetBuffer("matrix", places, 16, false);
  mesh.thinInstanceSetBuffer("dropColour", colours, 4, false);
  // Asking whether it is ready starts it compiling, as the screen opens: the first wound would be over before it was.
  material.isReady(mesh, true);
  const state = { drops: [] as Drop[] };
  const forward = new Vector3();
  const at = new Vector3();
  const long = new Vector3();
  const wide = new Vector3();
  const facing = new Vector3();

  /** Throws one drop of `from`'s wound at `born`. */
  const release = (cue: DamageCue, velocity: Vector3, radius: number, born: number) => {
    const from = new Vector3(...cue.point);
    const height = Math.max(0, from.y - FLOOR);
    const lands = born + (velocity.y + Math.sqrt(velocity.y * velocity.y + 2 * GRAVITY * height)) / GRAVITY;
    state.drops.push({ from, velocity, radius, matter: matterOf(cue), born, lands });
  };
  const count = ({ fewest, perLife, most }: Throw, cue: DamageCue, fresh: boolean): number => {
    const thrown = (fresh ? fewest : 0) + Math.min(most, cue.damage * perLife);
    // What is left of a drop is thrown as often as it is large, so a bite held on draws as much as one blow of its damage.
    return Math.floor(thrown * matterOf(cue).share + Math.random());
  };
  const squirt = (cue: DamageCue, fresh: boolean) => {
    const way = new Vector3(...cue.out);
    way.y += JET_RISE;
    way.normalize();
    const drops = count(JET, cue, fresh);
    for (let i = 0; i < drops; i++) {
      const late = i / drops;
      const speed = JET.fastest + (JET.slowest - JET.fastest) * late;
      const velocity = way.add(astray(JET_STRAY + matterOf(cue).stray)).scaleInPlace(speed * between(.92, 1.08));
      release(cue, velocity, between(JET.smallest, JET.largest), cue.time + JET.seconds * late);
    }
  };
  const spatter = (cue: DamageCue, fresh: boolean) => {
    const out = new Vector3(...cue.out);
    const way = along(out, new Vector3(...cue.way));
    const drops = count(FAN, cue, fresh);
    for (let i = 0; i < drops; i++) {
      const turn = FAN_OPENS * (between(-1, 1) + FAN_LEANS);
      const velocity = out.scale(Math.cos(turn)).addInPlace(way.scale(Math.sin(turn))).addInPlace(astray(FAN_STRAY + matterOf(cue).stray));
      velocity.scaleInPlace(between(FAN.slowest, FAN.fastest));
      // Most drops are small, and a few are large.
      const size = Math.random() ** 2;
      release(cue, velocity, FAN.smallest + (FAN.largest - FAN.smallest) * size, cue.time + between(0, FAN.seconds));
    }
  };
  return {
    add(cue, fresh) {
      switch (cue.mechanism) {
        case "blunt": return;
        case "point":
          squirt(cue, fresh);
          break;
        case "edge":
        case "axe":
          spatter(cue, fresh);
          break;
        default: {
          const never: never = cue.mechanism;
          throw new Error(`no drops for a wound by ${String(never)}`);
        }
      }
      if (state.drops.length > DROPS) state.drops.splice(0, state.drops.length - DROPS);
    },
    update(time, pixelAt) {
      state.drops = state.drops.filter(({ lands }) => time < lands + LIES_SECONDS);
      mesh.setEnabled(state.drops.length > 0);
      if (!state.drops.length) return;
      scene.activeCamera?.getDirectionToRef(Vector3.Forward(), forward);
      let shown = 0;
      for (const { from, velocity, radius, matter: { colour, streak }, born, lands } of state.drops) {
        if (time < born) continue;
        const flown = Math.min(time, lands) - born;
        velocity.scaleToRef(flown, at).addInPlace(from);
        at.y -= GRAVITY * flown * flown / 2;
        long.copyFrom(velocity);
        long.y -= GRAVITY * flown;
        const landed = time >= lands;
        if (landed) {
          long.y = 0;
          at.y = FLOOR;
        }
        const speed = long.length();
        if (speed > 1e-3) long.scaleInPlace(1 / speed);
        else long.set(1, 0, 0);
        Vector3.CrossToRef(long, landed ? Vector3.UpReadOnly : forward, wide);
        // One that flies straight at the camera has no width across the view, and is drawn round.
        if (wide.length() < 1e-3) Vector3.CrossToRef(long, Vector3.RightReadOnly, wide);
        wide.normalize();
        Vector3.CrossToRef(long, wide, facing);
        const width = Math.max(radius, MIN_RADIUS_PIXELS * pixelAt(at)) * (landed ? SPLASH : 1);
        long.scaleInPlace(width + speed * streak / (landed ? 4 : 2));
        wide.scaleInPlace(width);
        [long, wide, facing, at].forEach((column, k) => places.set([column.x, column.y, column.z, k === 3 ? 1 : 0], 16 * shown + 4 * k));
        const left = lands + LIES_SECONDS - time;
        // Blood on the floor darkens as it soaks in.
        const dark = landed ? .55 : 1;
        colours.set([colour[0] * dark, colour[1] * dark, colour[2] * dark, Math.min(1, left / DRIES_SECONDS)], 4 * shown);
        shown++;
      }
      mesh.thinInstanceCount = shown;
      mesh.setEnabled(shown > 0);
      if (!shown) return;
      mesh.thinInstanceBufferUpdated("matrix");
      mesh.thinInstanceBufferUpdated("dropColour");
      const grade = scene.imageProcessingConfiguration;
      material.setFloat("graded", grade.isEnabled && grade.applyByPostProcess ? 1 : 0);
    },
    clear() {
      state.drops.length = 0;
      mesh.setEnabled(false);
    },
    dispose() {
      mesh.dispose(false, false);
      material.dispose();
    },
  };
}

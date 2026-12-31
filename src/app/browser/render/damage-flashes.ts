import { Constants } from "@babylonjs/core/Engines/constants.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Mechanism } from "../../../combat/rulebook.ts";
import type { DamageCue } from "../../worker/damage-cues.ts";
import { woundSpray } from "./wound-spray.ts";

/** A tight contact burst, m across. */
const DIAMETER = .28;
/** A wound under this, HP, gets no number, and a blunt one only a spark. */
const NUMBER_MINIMUM = .1;

/** The marks a contact is shown by: a blunt blow's burst or spark, a cut's slash and a stab's needle. */
type Mark = "burst" | "spark" | "slash" | "stab";
/**
 * How each mark is shown: its size over a burst's, how solid it is, for how long, s, before it starts to fade and in all, and
 * whether it turns to lie along the blow.
 */
interface MarkLook {
  readonly scale: number;
  readonly opacity: number;
  readonly hold: number;
  readonly seconds: number;
  readonly turns: boolean;
  /** Draws it on 128 by 128 pixels, the way of the blow to the right. */
  draw(context: CanvasRenderingContext2D): void;
}

/** Fills the lens between two arcs from the left edge to the right, whose middles are at `top` and `bottom`. */
function lens(context: CanvasRenderingContext2D, inset: number, top: number, bottom: number): void {
  context.beginPath();
  context.moveTo(inset, 78);
  context.quadraticCurveTo(64, top, 128 - inset, 78);
  context.quadraticCurveTo(64, bottom, inset, 78);
  context.fill();
}

/** Fills a needle from the left to the right through the middle, `half` pixels to either side of it there. */
function needle(context: CanvasRenderingContext2D, inset: number, half: number): void {
  context.beginPath();
  context.moveTo(inset, 64);
  context.lineTo(74, 64 - half);
  context.lineTo(128 - inset, 64);
  context.lineTo(74, 64 + half);
  context.closePath();
  context.fill();
}

const MARKS: Readonly<Record<Mark, MarkLook>> = Object.freeze({
  burst: { scale: 1, opacity: 1, hold: 0, seconds: .18, turns: false, draw(context) {
    const colour = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    colour.addColorStop(0, "#fffbe4");
    colour.addColorStop(.25, "#ffe6b5");
    colour.addColorStop(.55, "#ef7963");
    colour.addColorStop(1, "rgba(210,65,50,0)");
    context.fillStyle = colour;
    context.beginPath();
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      const radius = i % 2 ? 20 : 64;
      const x = 64 + Math.cos(angle) * radius;
      const y = 64 + Math.sin(angle) * radius;
      if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
  } },
  spark: { scale: .5, opacity: .45, hold: .05, seconds: .2, turns: false, draw(context) {
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(47, 62);
    context.lineTo(18, 32);
    context.moveTo(64, 48);
    context.lineTo(64, 10);
    context.moveTo(81, 62);
    context.lineTo(113, 36);
    context.strokeStyle = "#302214";
    context.lineWidth = 20;
    context.stroke();
    context.strokeStyle = "#ffe1a3";
    context.lineWidth = 16;
    context.stroke();
  } },
  slash: { scale: 2, opacity: 1, hold: .07, seconds: .24, turns: true, draw(context) {
    context.fillStyle = "rgba(150,16,20,.85)";
    lens(context, 1, 22, 64);
    context.fillStyle = "#ffffff";
    lens(context, 14, 32, 58);
  } },
  stab: { scale: 1.7, opacity: 1, hold: .07, seconds: .24, turns: true, draw(context) {
    context.fillStyle = "rgba(150,16,20,.85)";
    needle(context, 1, 13);
    context.fillStyle = "#ffffff";
    needle(context, 12, 6);
  } },
});
/** A cut or a stab too light for a number is this much smaller. */
const LIGHT_SCALE = .6;
/** Wounds of one part by one mechanism this near in time, s, are one wound that goes on, as a bite held. */
const GOES_ON_SECONDS = .1;

/** The mark of a wound by `mechanism` that has taken `damage`, HP. */
function markOf(mechanism: Mechanism, damage: number): Mark {
  switch (mechanism) {
    case "blunt": return damage < NUMBER_MINIMUM ? "spark" : "burst";
    case "edge":
    case "axe": return "slash";
    case "point": return "stab";
    default: {
      const never: never = mechanism;
      throw new Error(`no mark for a wound by ${String(never)}`);
    }
  }
}

/** Minimum burst diameter in CSS pixels; the half-size spark retains visible strokes when zoomed out. */
const MIN_DIAMETER_PIXELS = 20;

/** A fighter's number stays this long after their last wound, s. A wound after that starts a new number from nothing. */
const NUMBER_SECONDS = .7;
/** On another wound the number moves to the new contact, counts up to the new total and is briefly larger. */
const GLIDE_SECONDS = .14;
const COUNT_SECONDS = .2;
const PULSE_SECONDS = .25;
const PULSE_GROWTH = .35;
/** Keep the damage number legible at a distance. */
const MIN_NUMBER_PIXELS = 40;
const NUMBER_HEIGHT = .32;

Effect.ShadersStore.contactMarkerVertexShader = `precision highp float;
attribute vec3 position; attribute vec2 uv; uniform mat4 worldViewProjection; varying vec2 markerUv;
void main(){markerUv=uv;gl_Position=worldViewProjection*vec4(position,1.0);}`;
/** The marker's picture as drawn, faded by its mesh. The post pipeline grades linear colour, so the picture is made linear for it. */
Effect.ShadersStore.contactMarkerFragmentShader = `precision highp float;
varying vec2 markerUv; uniform sampler2D marker; uniform float visibility, graded;
void main(){
  vec4 colour=texture2D(marker,markerUv);
  gl_FragColor=vec4(mix(colour.rgb,pow(colour.rgb,vec3(2.2)),graded),colour.a*visibility);
}`;

const CONTACT_MARKER = Object.freeze({ vertex: "contactMarker", fragment: "contactMarker" });

/**
 * A transparent contact marker that leaves depth and character silhouette masks untouched.
 * A marker is nothing but its picture, so it is drawn by its own shader: a standard material loses its
 * textures in the Tactical view, which turns the scene's textures off, and would draw a black quad.
 */
function markerMaterial(name: string, texture: DynamicTexture, scene: Scene): ShaderMaterial {
  const material = new ShaderMaterial(name, scene, CONTACT_MARKER, {
    attributes: ["position", "uv"], uniforms: ["worldViewProjection", "visibility", "graded"],
    samplers: ["marker"], needAlphaBlending: true,
  });
  material.setTexture("marker", texture);
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  // Skins may cover the physical contact point; the small marker stays readable over them.
  material.depthFunction = Constants.ALWAYS;
  material.stencil.enabled = true;
  material.stencil.mask = 0;
  // Markers share a material, so each one's fade is written as it binds.
  material.onBindObservable.add(mesh => {
    const effect = material.getEffect();
    const grade = scene.imageProcessingConfiguration;
    effect?.setFloat("visibility", mesh.visibility);
    effect?.setFloat("graded", grade.isEnabled && grade.applyByPostProcess ? 1 : 0);
  });
  return material;
}

/** A contact's mark: its mesh, how it wounds and which way, the damage its segment has taken so while it lasts and when last. */
interface Flash {
  readonly mesh: Mesh;
  readonly mechanism: Mechanism;
  readonly way: Vector3;
  damage: number;
  time: number;
}

/** What a fighter has lost since they were last left alone for `NUMBER_SECONDS`, and its number once there is enough to show. */
interface Loss {
  number: DamageNumber | null;
  /** Above the last contact, as high as the highest one, so that the number does not drop to a kicked shin and back. */
  readonly point: Vector3;
  damage: number;
  time: number;
}

/** One fighter's running total, HP (`damageNumber`). */
interface DamageNumber {
  readonly mesh: Mesh;
  /** The free place beside the contact it moves to, in label heights, and how far aside it is drawn now: null until first drawn. */
  offset: number;
  aside: number | null;
  /** Takes the total after another wound. */
  add(loss: Loss): void;
  update(time: number, loss: Loss, scale: number): void;
  dispose(): void;
}

/** Damage as the player reads it. */
const inTenths = (damage: number): string => String(Number(damage.toFixed(1)));

/** The number rises once. Another wound starts its fade over, and it swells when the wound changes what it says. */
function damageNumber(scene: Scene, colour: string, first: Loss): DamageNumber {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.font = "bold 64px sans-serif";
  context.lineWidth = 64 / 6;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.strokeStyle = "#100e16";
  context.fillStyle = colour;
  const texture = new DynamicTexture("damage number", canvas, scene, false);
  texture.hasAlpha = true;
  const material = markerMaterial("damage number", texture, scene);
  const mesh = CreatePlane("damage number", { width: .64, height: NUMBER_HEIGHT }, scene);
  mesh.material = material;
  mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
  mesh.isPickable = false;
  const born = first.time;
  const anchor = first.point.clone();
  const from = anchor.clone();
  const state = { before: first.damage, total: first.damage, hit: born, swelled: -Infinity, text: "" };
  /** The total counted up to at `time`. */
  const counted = (time: number) => {
    const share = Math.min(1, Math.max(0, time - state.hit) / COUNT_SECONDS);
    return state.before + (state.total - state.before) * share;
  };
  return {
    mesh,
    offset: 0,
    aside: null,
    add({ damage, time }) {
      from.copyFrom(anchor);
      state.before = counted(time);
      if (inTenths(damage) !== inTenths(state.total)) state.swelled = time;
      state.total = damage;
      state.hit = time;
    },
    update(time, loss, scale) {
      const text = inTenths(counted(time));
      if (text !== state.text) {
        state.text = text;
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.strokeText(text, 128, 64, 240);
        context.fillText(text, 128, 64, 240);
        texture.update();
      }
      const elapsed = time - loss.time;
      const glide = Math.min(1, elapsed / GLIDE_SECONDS);
      Vector3.LerpToRef(from, loss.point, glide * (2 - glide), anchor);
      const pulse = Math.sin(Math.PI * Math.min(1, (time - state.swelled) / PULSE_SECONDS));
      mesh.scaling.setAll(scale * (1 + PULSE_GROWTH * pulse));
      mesh.position.copyFrom(anchor);
      mesh.position.y += .18 * scale + .3 * Math.min(1, (time - born) / NUMBER_SECONDS);
      mesh.visibility = Math.min(1, (1 - elapsed / NUMBER_SECONDS) / .35);
    },
    dispose(): void {
      mesh.dispose(false, false);
      material.dispose();
      texture.dispose();
    },
  };
}

/** A label's centre and height in screen pixels relative to the camera axis. */
interface LabelSpace {
  readonly x: number;
  readonly y: number;
  readonly height: number;
}

/** `held` where that is still free, else the contact itself, then right and left of it by turns. Leaves room for the total to swell. */
function freeOffset(at: LabelSpace, placed: readonly LabelSpace[], held: number): number {
  const stride = 1.5;
  const free = (offset: number) => placed.every(other => {
    const gap = (at.height + other.height) / 2;
    return Math.abs(at.y - other.y) >= gap || Math.abs(at.x + offset * at.height - other.x) >= stride * gap;
  });
  if (free(held)) return held;
  for (let slot = 0; ; slot++) {
    const offset = (slot % 2 ? 1 : -1) * Math.ceil(slot / 2) * stride;
    if (free(offset)) return offset;
  }
}

/** The flashes of blows (`damageFlashes`). */
export interface DamageFlashes {
  /** Queues `cues`, each shown from its time. */
  add(cues: readonly DamageCue[]): void;
  /** Shows the flashes as they are at `time`, s. */
  update(time: number): void;
  /** Takes every flash away. */
  clear(): void;
  dispose(): void;
}

interface MarkMaterial {
  readonly material: ShaderMaterial;
  dispose(): void;
}

/** `mark`'s picture, as a material its flashes share. */
function markMaterial(mark: Mark, scene: Scene): MarkMaterial {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  MARKS[mark].draw(canvas.getContext("2d")!);
  const texture = new DynamicTexture(`damage ${mark}`, canvas, scene, false);
  texture.hasAlpha = true;
  texture.update();
  const material = markerMaterial(`damage ${mark}`, texture, scene);
  return { material, dispose() {
    material.dispose();
    texture.dispose();
  } };
}

/**
 * A mark at every contact that says how it wounds, with the blood a cut or a stab draws (`woundSpray`), and one number a fighter:
 * what they have lost since they were last left alone. Two numbers on screen are therefore two fighters. Animated only by the
 * displayed frame clock.
 */
export function damageFlashes(scene: Scene, colours: ReadonlyMap<string, string>): DamageFlashes {
  const spray = woundSpray(scene);
  const materials: Readonly<Record<Mark, MarkMaterial>> = {
    burst: markMaterial("burst", scene),
    spark: markMaterial("spark", scene),
    slash: markMaterial("slash", scene),
    stab: markMaterial("stab", scene),
  };
  // Every mark and number is drawn by one shader, compiled on this plane as the screen opens so that the first blow is marked too.
  const plate = CreatePlane("damage plate", { size: DIAMETER }, scene);
  plate.setEnabled(false);
  materials.burst.material.isReady(plate);
  const cameraPoint = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const placed: LabelSpace[] = [];
  const state = { pending: [] as DamageCue[], flashes: new Map<string, Flash>(), losses: new Map<string, Loss>(), time: 0 };
  /** Marks where `cue` landed, and throws what it draws. */
  const flashAt = (cue: DamageCue) => {
    const key = JSON.stringify([cue.fighter, cue.segment, cue.mechanism]);
    let flash = state.flashes.get(key);
    spray.add(cue, !flash || cue.time - flash.time > GOES_ON_SECONDS);
    if (!flash) {
      const mesh = CreatePlane("damage flash", { size: DIAMETER }, scene);
      mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
      mesh.isPickable = false;
      flash = { mesh, mechanism: cue.mechanism, way: new Vector3(), damage: 0, time: cue.time };
      state.flashes.set(key, flash);
    }
    if (cue.time - flash.time >= NUMBER_SECONDS) flash.damage = 0;
    flash.time = cue.time;
    flash.damage += cue.damage;
    flash.way.set(...cue.way);
    flash.mesh.position.set(cue.point[0], cue.point[1], cue.point[2]);
    flash.mesh.material = materials[markOf(flash.mechanism, flash.damage)].material;
  };
  /** Adds `cue` to its fighter's number. */
  const countIn = (cue: DamageCue) => {
    let loss = state.losses.get(cue.fighter);
    if (loss && cue.time - loss.time >= NUMBER_SECONDS) {
      loss.number?.dispose();
      loss = undefined;
    }
    if (!loss) {
      loss = { number: null, point: new Vector3(0, -Infinity, 0), damage: 0, time: cue.time };
      state.losses.set(cue.fighter, loss);
    }
    loss.damage += cue.damage;
    loss.time = cue.time;
    loss.point.set(cue.point[0], Math.max(loss.point.y, cue.point[1]), cue.point[2]);
    if (loss.number) loss.number.add(loss);
    else if (loss.damage >= NUMBER_MINIMUM) loss.number = damageNumber(scene, colours.get(cue.fighter)!, loss);
  };
  const clear = () => {
    state.pending.length = 0;
    spray.clear();
    for (const { mesh } of state.flashes.values()) mesh.dispose(false, false);
    for (const { number } of state.losses.values()) number?.dispose();
    state.flashes.clear();
    state.losses.clear();
  };
  return {
    add(cues: readonly DamageCue[]): void { state.pending.push(...cues); },
    update(time: number): void {
      state.pending = state.pending.filter(cue => {
        if (cue.time > time) return true;
        if (time - cue.time >= NUMBER_SECONDS) return false;
        flashAt(cue);
        countIn(cue);
        return false;
      });
      const passed = Math.max(0, time - state.time);
      state.time = time;
      const camera = scene.activeCamera;
      const engine = scene.getEngine();
      const height = engine.getRenderingCanvas()?.clientHeight || engine.getRenderHeight();
      const pixelsAtUnitDepth = camera ? height * camera.viewport.height * camera.getProjectionMatrix().m[5]! / 2 : 0;
      /** Metres a screen pixel covers at `point`, whose place before the camera is left in `cameraPoint`. */
      const pixelAt = (point: Vector3) => {
        if (camera) Vector3.TransformCoordinatesToRef(point, camera.getViewMatrix(), cameraPoint);
        const depth = camera?.mode === Camera.PERSPECTIVE_CAMERA ? Math.abs(cameraPoint.z) : 1;
        return pixelsAtUnitDepth > 0 ? depth / pixelsAtUnitDepth : 0;
      };
      spray.update(time, pixelAt);
      camera?.getDirectionToRef(Vector3.RightReadOnly, right);
      camera?.getDirectionToRef(Vector3.UpReadOnly, up);
      for (const [key, { mesh, mechanism, way, damage, time: began }] of state.flashes) {
        const elapsed = time - began;
        if (elapsed >= NUMBER_SECONDS) {
          mesh.dispose(false, false);
          state.flashes.delete(key);
          continue;
        }
        const mark = markOf(mechanism, damage);
        const { scale, opacity, hold, seconds, turns } = MARKS[mark];
        mesh.setEnabled(elapsed < seconds);
        mesh.visibility = Math.max(0, opacity * (1 - Math.max(0, elapsed - hold) / (seconds - hold)));
        if (turns) mesh.rotation.z = Math.atan2(Vector3.Dot(way, up), Vector3.Dot(way, right));
        const size = turns && damage < NUMBER_MINIMUM ? scale * LIGHT_SCALE : scale;
        const minimum = MIN_DIAMETER_PIXELS * pixelAt(mesh.position) / DIAMETER;
        mesh.scaling.setAll(size * Math.max(minimum, .7 + .3 * Math.min(1, elapsed / seconds)));
      }
      placed.length = 0;
      for (const [fighter, loss] of state.losses) {
        const { number } = loss;
        if (time - loss.time >= NUMBER_SECONDS) {
          number?.dispose();
          state.losses.delete(fighter);
          continue;
        }
        if (!number) continue;
        const scale = Math.max(1, MIN_NUMBER_PIXELS * pixelAt(loss.point) / NUMBER_HEIGHT);
        number.update(time, loss, scale);
        const metresPerPixel = pixelAt(number.mesh.position);
        if (metresPerPixel === 0) continue;
        const label = {
          x: cameraPoint.x / metresPerPixel,
          y: cameraPoint.y / metresPerPixel,
          height: NUMBER_HEIGHT * scale / metresPerPixel,
        };
        number.offset = freeOffset(label, placed, number.offset);
        number.aside ??= number.offset;
        number.aside += (number.offset - number.aside) * Math.min(1, passed / GLIDE_SECONDS);
        label.x += number.offset * label.height;
        placed.push(label);
        right.scaleAndAddToRef(number.aside * NUMBER_HEIGHT * scale, number.mesh.position);
      }
    },
    clear,
    dispose(): void {
      clear();
      spray.dispose();
      plate.dispose();
      for (const { dispose } of Object.values(materials)) dispose();
    },
  };
}

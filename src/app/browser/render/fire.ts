import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Camera } from "@babylonjs/core/Cameras/camera.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import "@babylonjs/core/Rendering/depthRendererSceneComponent.js";
import "@babylonjs/core/Shaders/ShadersInclude/packingFunctions.js";

/** A flame volume's sides, m. */
export interface FlameSize {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
}

/** A small world-aligned volume above the basket, m, set by eye. */
const FLAME_VOLUME: FlameSize = Object.freeze({ width: .6, height: .82, depth: .6 });

Effect.ShadersStore.volumeFireVertexShader = `precision highp float;
attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 flamePosition;
void main(){flamePosition=position;gl_Position=worldViewProjection*vec4(position,1.0);}`;
/** Integrate emission through a 3D density field. Noise advects upward in the torch's space, never in screen space. */
Effect.ShadersStore.volumeFireFragmentShader = `precision highp float;
#define STEPS 24.0
#define SPARKS 7.0
varying vec3 flamePosition;
uniform vec3 rayDirection, eyePosition, tint; uniform float time, phase, fade, orthographic;
uniform sampler2D sceneDepth; uniform vec2 screenSize;
uniform mat4 worldViewProjection; uniform vec3 depthValues;
#ifdef PACKED_DEPTH
#include<packingFunctions>
#endif
float fireHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float fireNoise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(fireHash(i),fireHash(i+vec3(1,0,0)),f.x),
    mix(fireHash(i+vec3(0,1,0)),fireHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(fireHash(i+vec3(0,0,1)),fireHash(i+vec3(1,0,1)),f.x),
    mix(fireHash(i+vec3(0,1,1)),fireHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
void main(){
  vec3 ray=normalize(mix(flamePosition-eyePosition,rayDirection,orthographic));
  vec3 bounds=vec3(${FLAME_VOLUME.width/2},${FLAME_VOLUME.height/2},${FLAME_VOLUME.depth/2});
  // The rasterized front face is the ray's entry. The slab intersection gives its exit.
  vec3 safeRay=(step(vec3(0),ray)*2.0-1.0)*max(abs(ray),vec3(.00001));
  vec3 farPlane=max((-bounds-flamePosition)/safeRay,(bounds-flamePosition)/safeRay);
  vec4 depthSample=texture2D(sceneDepth,gl_FragCoord.xy/screenSize);
#ifdef PACKED_DEPTH
  float solidDepth=unpack(depthSample);
#else
  float solidDepth=depthSample.r;
#endif
  // Babylon's linear depth is projected Z, offset and scaled by its depth range.
  float entryDepth=((worldViewProjection*vec4(flamePosition,1.0)).z*depthValues.z+depthValues.x)/depthValues.y;
  float rayDepth=(worldViewProjection*vec4(ray,0.0)).z*depthValues.z/depthValues.y;
  float solidDistance=(solidDepth-entryDepth)/rayDepth;
  // This pixel is drawn, so what the map holds before it is a wall that was cut away.
  if(solidDistance<0.0)solidDistance=1000.0;
  float stepLength=max(0.0,min(solidDistance,min(farPlane.x,min(farPlane.y,farPlane.z))))/STEPS;
  if(stepLength<=0.0)discard;
  vec3 radiance=vec3(0);float opacity=0.0;
  float clock=time+phase;
  for(float i=0.5;i<STEPS;i++){
    vec3 p=flamePosition+ray*i*stepLength;
    // Across the flame from its axis, 1 at the volume's sides, and up it from 0 to 1.
    vec2 across=p.xz/bounds.xz;
    float height=p.y/bounds.y*.5+.5;
    float body=.56*pow(1.0-height,1.35)*smoothstep(-.12,.06,height)+.02;
    // Where even the wildest tongue does not reach there is nothing to add up.
    if(length(across)-body>.2+.36*height)continue;
    across+=vec2(sin(height*6.0-clock*3.1),cos(height*5.0-clock*2.6))*.13*height;
    // Tongues are long and thin: the noise is stretched upward, rises faster than it changes, and its finer part tears the edge.
    vec3 flow=vec3(across.x*3.9,height*4.6-clock*1.9,across.y*3.9);
    flow.xz+=(fireNoise(flow*1.6+19.0)-.5)*1.3;
    float tongue=fireNoise(flow)*.5+fireNoise(flow*vec3(2.6,2.2,2.6)+7.3)*.3+fireNoise(flow*vec3(5.7,4.6,5.7)+3.1)*.2;
    tongue=(tongue-.5)*2.4;
    float field=body-length(across)+tongue*(.2+.2*height);
    float density=smoothstep(0.0,.3,field)*smoothstep(-.45,.35,tongue)*smoothstep(0.0,.03,height)*(1.0-smoothstep(.6,.9,height));
    // Hottest at its heart, and the cooler the higher.
    float heat=clamp(field*.9+tongue*.3+.12+.8*exp(-13.0*dot(across,across))*(1.0-height)-height*.75,0.0,1.0);
    // What has cooled is smoke, too thin to see: no dark scrap of flame hangs loose over the rest.
    density*=smoothstep(.08,.3,heat);
    vec3 emission=mix(vec3(1.25,.15,.008),vec3(2.4,.6,.035),smoothstep(.05,.55,heat))*tint;
    emission=mix(emission,vec3(5.2,2.6,.5),smoothstep(.55,1.05,heat));
    emission=mix(emission,vec3(9.0,7.2,3.6),smoothstep(.78,1.0,heat));
    float absorb=1.0-exp(-density*stepLength*15.0);
    radiance+=(1.0-opacity)*absorb*emission;
    opacity+=(1.0-opacity)*absorb;
    if(opacity>.985)break;
  }
  // The air about it glows, by how near the ray passes the flame's lower half, and not at all at the volume's sides.
  vec3 middle=vec3(0.0,-.15,0.0)*bounds-flamePosition;
  float past=dot(middle,ray);
  float beside=length((middle-ray*past)/bounds);
  float glow=past<solidDistance?.42*pow(max(0.0,1.0-beside/.85),2.0):0.0;
  radiance+=(1.0-opacity)*glow*vec3(2.0,.62,.12)*tint;
  opacity+=(1.0-opacity)*glow;
  // Sparks fly up out of it, each a moving point: how near the ray passes one is how much of it shows.
  for(float i=0.0;i<SPARKS;i++){
    float age=fract(clock*(.23+.05*i)+i*.37);
    float turn=i*2.4+floor(clock*(.23+.05*i)+i*.37)*1.7;
    float away=(.18+.55*age)*fract(i*.61+.35);
    vec3 spark=vec3(cos(turn)*away+.12*sin(clock*2.3+i*2.0)*age,age*1.7-.7,sin(turn)*away)*bounds-flamePosition;
    float along=dot(spark,ray);
    if(along<0.0||along>solidDistance)continue;
    float shown=(1.0-smoothstep(.004,.01,length(spark-ray*along)))*(1.0-age*age);
    radiance+=vec3(5.0,1.7,.25)*tint*shown;
    opacity=max(opacity,shown);
  }
  if(opacity<.002)discard;
  // Alpha blending expects straight colour; fade also dims HDR emission at the cutaway.
  gl_FragColor=vec4(radiance/max(opacity,.001)*fade,opacity*fade);
}`;

const VOLUME_FIRE = Object.freeze({ vertex: "volumeFire", fragment: "volumeFire" });

/**
 * The one material every torch's flame draws with, and each flame's own fade. The fade is written as a flame binds:
 * `ShaderMaterial.bind` always ends by notifying `onBindObservable` with the mesh, even when it skipped re-uploading
 * the material's own uniforms. It is never written through `material.setFloat`, whose value would be re-bound over
 * the flame's whenever the material rebinds. A flame with no fade set is drawn whole.
 */
export function flames(scene: Scene) {
  // Full-precision depth keeps a volume's intersection with nearby stone stable.
  const depth = scene.enableDepthRenderer(undefined, false, true, Texture.NEAREST_SAMPLINGMODE);
  // The depth renderer creates a fixed-size texture. Match it to the canvas as the arena resizes.
  const depthMap = depth.getDepthMap();
  // Only what a flame burns in is drawn to it (`holdBy`): it is the scene drawn once more.
  depthMap.renderList = [];
  const engine = scene.getEngine();
  const resize = engine.onResizeObservable.add(() => {
    const width = engine.getRenderWidth(true);
    const height = engine.getRenderHeight(true);
    const size = depthMap.getSize();
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) depthMap.resize({ width, height });
  });
  const material = new ShaderMaterial("volume.fire", scene, VOLUME_FIRE, {
    attributes: ["position"],
    uniforms: [
      "worldViewProjection", "rayDirection", "eyePosition", "orthographic", "time", "phase", "fade", "tint", "screenSize", "depthValues",
    ],
    samplers: ["sceneDepth"],
    defines: depth.isPacked ? ["#define PACKED_DEPTH"] : [],
    needAlphaBlending: true,
  });
  material.setTexture("sceneDepth", depthMap);
  material.disableDepthWrite = true;
  material.setFloat("time",0);
  const fades = new Map<AbstractMesh, number>();
  const tints = new Map<AbstractMesh, Color3>();
  const white=Color3.White();
  const state = { time: 0 };
  const direction=new Vector3();
  const eye=new Vector3();
  const forward=Vector3.Forward();
  const binding = material.onBindObservable.add(mesh => {
    const camera = scene.activeCamera;
    if (!camera) return;
    const engine = scene.getEngine();
    const ortho = camera.mode === Camera.ORTHOGRAPHIC_CAMERA;
    // Match the depth renderer's range in perspective and orthographic projections.
    const near = ortho ? (!engine.useReverseDepthBuffer && engine.isNDCHalfZRange ? 0 : 1)
      : (engine.useReverseDepthBuffer || !engine.isNDCHalfZRange ? camera.minZ : 0);
    const far = engine.useReverseDepthBuffer && engine.isNDCHalfZRange ? 0 : ortho ? 1 : camera.maxZ;
    material.getEffect()?.setFloat3("depthValues", near, near + far, engine.useReverseDepthBuffer ? -1 : 1);
    material.getEffect()?.setFloat2("screenSize", engine.getRenderWidth(), engine.getRenderHeight());
    camera.getDirectionToRef(forward,direction);
    direction.divideInPlace(mesh.scaling);
    eye.copyFrom(camera.globalPosition).subtractInPlace(mesh.position).divideInPlace(mesh.scaling);
    material.getEffect()?.setVector3("rayDirection",direction);
    material.getEffect()?.setVector3("eyePosition",eye);
    material.getEffect()?.setFloat("orthographic",ortho ? 1 : 0);
    material.getEffect()?.setFloat("phase",mesh.position.x*1.37+mesh.position.z*2.19);
    material.getEffect()?.setFloat("fade", fades.get(mesh) ?? 1);
    material.getEffect()?.setColor3("tint", tints.get(mesh) ?? white);
  });
  return {
    /** A world-aligned flame volume, scaled in metres independently of its density field. */
    create(name: string, at: Vector3, size: FlameSize = FLAME_VOLUME) {
      const flame = MeshBuilder.CreateBox(name, { ...FLAME_VOLUME }, scene);
      flame.position.copyFrom(at);
      flame.scaling.set(size.width / FLAME_VOLUME.width, size.height / FLAME_VOLUME.height, size.depth / FLAME_VOLUME.depth);
      flame.material = material;
      flame.isPickable = false;
      return flame;
    },
    holdBy(meshes: readonly AbstractMesh[]): void { depthMap.renderList = [...meshes]; },
    burn(seconds: number): number {
      state.time += Math.min(seconds, .05);
      material.setFloat("time", state.time);
      return state.time;
    },
    setTint(flame: AbstractMesh, color: Color3): void { tints.set(flame,color); },
    setFade(flame: AbstractMesh, fade: number): void { fades.set(flame, fade); },
    dispose(): void {
      material.onBindObservable.remove(binding);
      engine.onResizeObservable.remove(resize);
    },
  };
}

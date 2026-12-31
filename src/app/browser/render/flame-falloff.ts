import { ShaderStore } from "@babylonjs/core/Engines/shaderStore.js";
import "@babylonjs/core/Shaders/ShadersInclude/pbrDirectLightingFalloffFunctions.js";

const NAME = "pbrDirectLightingFalloffFunctions";
/** How a light with a range falls off in Babylon's GLSL: by the square of its distance, and without end as that comes to nothing. */
const POINT = "float lightDistanceFalloff=1.0/maxEps(lightDistanceSquared);float factor=";
/** The square of how near a flame its light stops growing, m2, set by eye. */
const NEAR = 2;
const FLAME = `float lightDistanceFalloff=1.0/(lightDistanceSquared+${NEAR.toFixed(1)});float factor=`;

/**
 * Has the lights that fade at their range (`fadeAtRange`) fall off as a flame's does and not as a point's. A flame has a size, so what
 * stands beside it is lit little more than what stands a step away; beside a point it would be lit hundreds of times as much, and
 * be white whatever its own colour and the fire's. Far off the two are the same.
 *
 * It must run before the first material compiles, which `BurningLights` does by calling it first.
 */
export function flameFalloff(): void {
  const source = ShaderStore.IncludesShadersStore[NAME];
  if (source === undefined) throw new Error(`${NAME} is not registered.`);
  if (source.includes(FLAME)) return;
  if (!source.includes(POINT)) throw new Error(`${NAME} no longer has the falloff a flame's replaces; find it again for this Babylon.`);
  ShaderStore.IncludesShadersStore[NAME] = source.replace(POINT, FLAME);
}

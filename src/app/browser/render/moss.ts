import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";

/**
 * Moss that lies in a floor's joints, of `map` (`moss.png`, `scripts/forge/build-assets.py`): it thins out by the map's
 * alpha, and does not shine.
 */
export function mossMaterial(scene: Scene, name: string, map: BaseTexture): PBRMaterial {
  const moss = new PBRMaterial(name, scene);
  moss.albedoTexture = map;
  moss.albedoTexture.hasAlpha = true;
  moss.useAlphaFromAlbedoTexture = true;
  moss.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
  moss.metallic = 0;
  moss.roughness = 1;
  moss.specularIntensity = .1;
  return moss;
}

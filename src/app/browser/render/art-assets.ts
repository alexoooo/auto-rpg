import { KhronosTextureContainer2 } from "@babylonjs/core/Misc/khronosTextureContainer2.js";
import { MeshoptCompression } from "@babylonjs/core/Meshes/Compression/meshoptCompression.js";
import "@babylonjs/core/Materials/Textures/Loaders/ktxTextureLoader.js";
import { publicAssetUrl } from "../asset-url.ts";

interface ArtManifest {
  characters: Record<string, { model: { uri: string }; animated: { uri: string } }>;
  models: Record<string, { uri: string }>;
  textures: Record<string, { uri: string }>;
  decoders: Record<string, string> & { meshopt: string };
}

export interface ArtAssets {
  model(id: string): string;
  texture(id: string): string;
}

let loading: Promise<ArtManifest> | null = null;

/**
 * Hashed resources share URLs across consumers; decoder dependencies stay on this origin. The list
 * itself has one address and names those hashed files, so it is checked against the server on
 * each load: a copy the browser kept from before a publish names files that are gone.
 */
async function manifest(): Promise<ArtManifest> {
  loading ??= fetch(publicAssetUrl("/assets/generated/manifest.json"), { cache: "no-cache" }).then(async response => {
    if (!response.ok) throw new Error(`Art manifest could not load (${response.status})`);
    const value = await response.json() as ArtManifest;
    const { meshopt, ...ktx } = value.decoders;
    const decoders = Object.fromEntries(Object.entries(ktx).map(([key, uri]) => [key, publicAssetUrl(`/assets/generated/${uri}`)]));
    Object.assign(KhronosTextureContainer2.URLConfig, decoders);
    MeshoptCompression.Configuration.decoder.url = publicAssetUrl(`/assets/generated/${meshopt}`);
    return value;
  }).catch(error => {
    loading = null;
    throw error;
  });
  return loading;
}

const url = (asset: { uri: string } | undefined, id: string): string => {
  if (!asset) throw new Error(`Unknown art: ${id}`);
  return publicAssetUrl(`/assets/generated/${asset.uri}`);
};

/** A ready resolver also guarantees decoder configuration before any resource is opened. */
export async function loadArtAssets(): Promise<ArtAssets> {
  const value = await manifest();
  return { model: id => url(value.models[id], id), texture: id => url(value.textures[id], id) };
}

/** The URL of character `model`'s art in `form`: as it is drawn in play, or with its animations. */
export async function characterAssetUrl(model: string, form: "model" | "animated"): Promise<string> {
  const value = await manifest();
  const asset = value.characters[model];
  if (!asset) throw new Error(`Unknown character art: ${model}`);
  return publicAssetUrl(`/assets/generated/${asset[form].uri}`);
}

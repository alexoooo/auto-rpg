/**
 * **A data asset**: what a key's data is shipped as (`DataLoader`), its JSON file named by
 * `dataAsset(new URL(path, import.meta.url))`. The built game holds it packed and gzipped (`pack`),
 * one `.bin` file whichever of the page's and its workers' code names it (`dataAssets`,
 * `vite.config.ts`), fetched when loaded; Node and the development server read the JSON.
 */
import { unpack } from "./packed.ts";

/** Node's modules, where this runs in Node: none in a page or a worker. */
const node = (globalThis as { readonly process?: { getBuiltinModule?(id: string): unknown } }).process;

/**
 * **The value of the packed file at `url`, at once**, for what a module needs as it loads: a body's
 * measures, a gait's envelope. Node reads the file; the build and the development server write its
 * value into the code in place of the call (`dataInCode`, `scripts/data-assets.mjs`).
 */
export function dataInCode(url: URL): unknown {
  const files = node?.getBuiltinModule?.("node:fs") as { readFileSync(path: URL): Uint8Array } | undefined;
  const zlib = node?.getBuiltinModule?.("node:zlib") as { gunzipSync(bytes: Uint8Array): Uint8Array<ArrayBuffer> } | undefined;
  if (!files || !zlib) throw new Error(`${url.href}: the page's code should hold its value`);
  return unpack(zlib.gunzipSync(files.readFileSync(url)));
}

/** The bytes at `url`: the file read, in Node, else fetched. */
export async function bytesAt(url: URL): Promise<Uint8Array<ArrayBuffer>> {
  if (url.protocol === "file:") {
    const files = node?.getBuiltinModule?.("node:fs/promises") as { readFile(path: URL): Promise<Uint8Array<ArrayBuffer>> } | undefined;
    if (!files) throw new Error(`${url.href}: a file is read only in Node`);
    return files.readFile(url);
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url.href}: ${response.status} ${response.statusText}`);
  return new Uint8Array(await response.arrayBuffer());
}

/** **The value at `url`**: packed and gzipped where it is a `.bin`, else JSON. */
export async function dataAsset(url: URL): Promise<unknown> {
  const bytes = await bytesAt(url);
  if (!url.pathname.endsWith(".bin")) return JSON.parse(new TextDecoder().decode(bytes));
  return unpack(new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()));
}

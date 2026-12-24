import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { pack } from "../src/core/data/packed.ts";
import { readData } from "./data-file.mjs";

/** What names a data asset's JSON (`dataAsset`, `src/core/data/asset.ts`). */
const NAMED = /dataAsset\(new URL\("([^"]+\.json)", import\.meta\.url\)\)/g;

/**
 * **The build's plugin packing every data asset** (`pack`, `src/core/data/packed.ts`), gzipped: a
 * module naming one's JSON names its `.bin` instead, one file of the same name from the page's code
 * and each worker's.
 * @returns {import("vite").Plugin}
 */
export const dataAssets = () => ({ name: "data-assets", apply: "build", enforce: "pre",
  transform(code, id) {
    if (!code.includes("dataAsset(new URL(")) return null;
    return code.replace(NAMED, (_named, path) => {
      const file = fileURLToPath(new URL(path, pathToFileURL(id.split("?")[0])));
      this.addWatchFile(file);
      const packed = this.emitFile({ type: "asset", name: `${basename(file, ".json")}.bin`, source: gzipSync(pack(JSON.parse(readFileSync(file, "utf8"))), { level: 9 }) });
      return `dataAsset(new URL(import.meta.ROLLUP_FILE_URL_${packed}, import.meta.url))`;
    });
  },
});

/** What names a packed file read as a module loads (`dataInCode`, `src/core/data/asset.ts`). */
const IN_CODE = /dataInCode\(new URL\("([^"]+\.bin)", import\.meta\.url\)\)/g;

/**
 * **The plugin writing what a module needs as it loads into its code**: the value of each packed
 * file named so, in the build and the development server alike.
 * @returns {import("vite").Plugin}
 */
export const dataInCode = () => ({ name: "data-in-code", enforce: "pre",
  transform(code, id) {
    if (!code.includes("dataInCode(new URL(")) return null;
    return code.replace(IN_CODE, (_named, path) => {
      const file = fileURLToPath(new URL(path, pathToFileURL(id.split("?")[0])));
      this.addWatchFile(file);
      return `(${JSON.stringify(readData(file))})`;
    });
  },
});

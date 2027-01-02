import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import { currentBuildIdentity } from "./scripts/build-identity.mjs";
import { dataAssets, dataInCode } from "./scripts/data-assets.mjs";

const sourcePath = (file: string): string => decodeURIComponent(new URL(file, import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1");
const identityModules = ["./src/app/node/build-identity.ts", "./src/app/browser/build-identity.ts"].map(sourcePath);

/** The build's identity as this config last read it; the page's plugin and the workers' share it. */
let current: string | null = null;

/**
 * The build's identity in its module, as Node reads it (`currentBuildIdentity`): one value for the
 * page's bundle and the world worker's, read again once a file changes.
 */
const identity = (): Plugin => {
  let server: ViteDevServer | null = null;
  return { name: "recording-build-identity", enforce: "pre",
    configureServer(started) { server = started; },
    load(id) {
      if (identityModules.includes(id.replaceAll("\\", "/"))) return `export const BUILD_IDENTITY = ${JSON.stringify(current ??= currentBuildIdentity())};\n`;
    },
    watchChange() {
      current = null;
      for (const module of identityModules) server?.moduleGraph.onFileChange(module);
    },
  };
};

/**
 * Cross-origin isolation, so a fight's minds may share memory with their workers
 * (`pageMinds`, `src/app/browser/worker/minds.ts`); a host that sets no headers gets them from `coi-sw.js`
 * (`src/app/browser/isolate.ts`).
 */
const ISOLATED = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };

export default defineConfig({
  root: "src/app/browser",
  publicDir: "../../../public",
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [identity(), dataAssets(), dataInCode()],
  // strictPort: when 5180 is taken, usually by a forgotten dev server, fail rather than move to
  // 5181 and leave the old server's stale build on the address you are reading.
  server: {
    port: 5180, strictPort: true, headers: ISOLATED,
    // A change to a file never reloads an open page, which would end the fight on it: a refresh gets the new code.
    hmr: false,
    // Research runs, toolchains and disposable work (`.tmp`, worktrees among it) are not browser
    // source. Watching them costs needless invalidations; on Windows an archive being extracted can
    // fail the watcher with EBUSY, and crawling `.tools` (toolchains, tens of thousands of files)
    // starves the server for minutes at startup. The watcher does not read `.gitignore`.
    watch: { ignored: ["**/research/runs/**", "**/.tools/**", "**/.tmp/**", "**/.cache/art/**"] },
    // Transform the browser entry graphs at server startup, before navigation
    // has to discover and wait on each level of their imports.
    warmup: { clientFiles: ["./app.ts", "./arena/main.ts", "./dungeon/main.ts", "./lab/main.ts"] },
  },
  preview: { headers: ISOLATED },
  // The world's worker (`src/app/browser/worker/world.worker.ts`) loads its engine and minds' data
  // as chunks, which the default `iife` worker format cannot bundle.
  worker: { format: "es", plugins: () => [identity(), dataAssets(), dataInCode()] },
  build: {
    outDir: "../../../dist",
    emptyOutDir: true,
    target: "es2022",
    chunkSizeWarningLimit: 4096,
    // A packed file is known by its name (`dataAsset`), so a small one stays a file too.
    assetsInlineLimit: (file) => file.endsWith(".bin") ? false : undefined,
    // Every page is named here; absolute paths also resolve in the dev dependency scanner.
    rollupOptions: { input: {
      index: sourcePath("./src/app/browser/index.html"),
      characterLab: sourcePath("./src/app/browser/character-lab/index.html"),
    } },
  },
});

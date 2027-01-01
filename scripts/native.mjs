/**
 * Builds motor control's solvers (`src/control/native/lib.rs`) into the WebAssembly the game loads,
 * `src/control/native/solvers.bin`: run it after a change of the Rust, and commit both. It needs Rust
 * with the `wasm32-unknown-unknown` target; nothing else of the project does.
 *
 *   npm run native
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { writeData } from "./data-file.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const CRATE = path.join(ROOT, "src/control/native");
const TARGET = path.join(ROOT, ".tools/native");
const FLAGS = "-C target-feature=+simd128 -C link-arg=-zstack-size=65536";

execFileSync("cargo", ["build", "--release", "--target", "wasm32-unknown-unknown", "--manifest-path", path.join(CRATE, "Cargo.toml"),
  "--target-dir", TARGET], { stdio: "inherit", env: { ...process.env, RUSTFLAGS: FLAGS } });
const bytes = readFileSync(path.join(TARGET, "wasm32-unknown-unknown/release/solvers.wasm"));
writeData(path.join(CRATE, "solvers.bin"), { bytes: bytes.toString("base64") });
console.log(`src/control/native/solvers.bin: ${bytes.length} bytes of WebAssembly`);

import { dataInCode } from "../core/data/asset.ts";

/** The solvers' WebAssembly, in base64, as `npm run native` builds it. */
const native = dataInCode(new URL("./native/solvers.bin", import.meta.url)) as { readonly bytes: string };

/** **Motor control's solvers** (`native/lib.rs`): where each keeps its numbers (`Io`), how many they are, and its calls. */
interface Solvers {
  readonly memory: WebAssembly.Memory;
  readonly reach_io: () => number;
  readonly reach_size: () => number;
  /** An inverse kinematics asked and answered (`reach.ts`): 0, or why it was refused. */
  readonly reach_solve: () => number;
  readonly rows_io: () => number;
  readonly rows_size: () => number;
  /** A body's weighted least squares (`solve.ts`). */
  readonly rows_solve: () => void;
  readonly share_io: () => number;
  readonly share_size: () => number;
  /** A problem of the ground's wrench written, and a wrench shared in it (`contact-wrench.ts`). */
  readonly share_prepare: () => void;
  readonly share_solve: () => void;
  readonly sweep_io: () => number;
  readonly sweep_size: () => number;
  /** What a stroke goes through of a body (`src/skills/perception/sweep.ts`). */
  readonly sweep_cross: () => void;
}

let loaded: Solvers | null = null;

/** The solvers of this realm, loaded when one is first asked for. */
export function solvers(): Solvers {
  if (loaded) return loaded;
  const text = atob(native.bytes);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return loaded = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports as object as Solvers;
}

/**
 * A solver's own numbers, `size` of them from `at`, which its caller reads as `length`: one set a realm, written by
 * each question before it is asked. The solvers' memory never grows, so they stay where they are.
 */
export function solverNumbers(at: number, size: number, length: number): Float64Array {
  if (size !== length) throw new Error("src/control/native/solvers.bin is not of this code: npm run native");
  return new Float64Array(solvers().memory.buffer, at, length);
}

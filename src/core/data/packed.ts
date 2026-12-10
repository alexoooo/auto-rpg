/**
 * **A JSON value packed**: its shape as JSON text with each number swapped for the column it went
 * to, and its numbers in three typed columns: every integer int32 holds, every other number float32
 * holds exactly, and the rest as float64, so it comes back exactly as it went. The built game ships
 * its data assets so (`dataAssets`, `vite.config.ts`), gzipped: a fitted tree's or network's numbers
 * take about half what their text does, and are read faster.
 *
 * Laid out as four uint32 (the shape's bytes and each column's length), the shape, then the
 * columns, each starting on 8 bytes; in the byte order of the machine that packed it, little-endian
 * wherever the game runs.
 */

/** The column a number goes to: the shape holds this in its place. */
const INT = 0;
const SINGLE = 1;
const DOUBLE = 2;

const padded = (bytes: number): number => Math.ceil(bytes / 8) * 8;

/** Where the shape and each column start, and where the last ends. */
function layout(shape: number, ints: number, singles: number, doubles: number): readonly number[] {
  const at = [16];
  for (const bytes of [shape, ints * 4, singles * 4]) at.push(at[at.length - 1] + padded(bytes));
  return [...at, at[3] + doubles * 8];
}

/** **`value` packed**: a JSON value, as `JSON.stringify` writes it. */
export function pack(value: unknown): Uint8Array {
  const columns: [number[], number[], number[]] = [[], [], []];
  const shape = new TextEncoder().encode(JSON.stringify(value, (_key, x: unknown) => {
    if (typeof x !== "number") return x;
    const column = (x | 0) === x ? INT : Math.fround(x) === x ? SINGLE : DOUBLE;
    columns[column].push(x);
    return column;
  }));
  const lengths = [shape.length, columns[INT].length, columns[SINGLE].length, columns[DOUBLE].length] as const;
  const at = layout(...lengths);
  const buffer = new ArrayBuffer(at[4]);
  new Uint32Array(buffer, 0, 4).set(lengths);
  new Uint8Array(buffer).set(shape, at[0]);
  new Int32Array(buffer, at[1], columns[INT].length).set(columns[INT]);
  new Float32Array(buffer, at[2], columns[SINGLE].length).set(columns[SINGLE]);
  new Float64Array(buffer, at[3], columns[DOUBLE].length).set(columns[DOUBLE]);
  return new Uint8Array(buffer);
}

/** **The value `bytes` pack** (`pack`). */
export function unpack(bytes: Uint8Array): unknown {
  // A column is read in place, so it must start on 8 bytes.
  const { buffer, byteOffset } = bytes.byteOffset % 8 === 0 ? bytes : bytes.slice();
  const [shape, ints, singles, doubles] = new Uint32Array(buffer, byteOffset, 4);
  const at = layout(shape, ints, singles, doubles).map((offset) => byteOffset + offset);
  const columns = [new Int32Array(buffer, at[1], ints), new Float32Array(buffer, at[2], singles), new Float64Array(buffer, at[3], doubles)];
  const next = [0, 0, 0];
  // Walked in the order the replacer met the numbers, the text's; faster than a reviver.
  const filled = (x: unknown): unknown => {
    if (typeof x === "number") return columns[x][next[x]++];
    if (typeof x !== "object" || x === null) return x;
    const holder = x as Record<string, unknown>;
    if (Array.isArray(x)) for (let i = 0; i < x.length; i++) holder[i] = filled(holder[i]);
    else for (const key in holder) holder[key] = filled(holder[key]);
    return x;
  };
  return filled(JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, at[0], shape))));
}

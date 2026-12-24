/**
 * **A JSON value packed**: its shape as JSON text with each number swapped for the column it went
 * to, and its numbers in typed columns, each in the first that holds it exactly (`COLUMNS`): a byte, an
 * int32, a float32 or a float64, so it comes back exactly as it went. The built game ships
 * its data assets so (`dataAssets`, `vite.config.ts`), gzipped: a fitted tree's or network's numbers
 * take about half what their text does, and are read faster.
 *
 * Laid out as uint32s (the shape's bytes and each column's length), the shape, then the
 * columns, each starting on 8 bytes; in the byte order of the machine that packed it, little-endian
 * wherever the game runs.
 */

/** The columns, in the order a number is tried in them: the shape holds its column's place here in the number's. */
const COLUMNS = [Int8Array, Int32Array, Float32Array, Float64Array] as const;

/** The first column that holds `x` exactly. */
function columnOf(x: number): number {
  if ((x | 0) !== x) return Math.fround(x) === x ? 2 : 3;
  return x << 24 >> 24 === x ? 0 : 1;
}

const padded = (bytes: number): number => Math.ceil(bytes / 8) * 8;

/** Where the shape and each column start, and where the last ends. */
function layout([shape, ...lengths]: readonly number[]): readonly number[] {
  const at = [padded((COLUMNS.length + 1) * 4)];
  const sizes = lengths.map((length, i) => length * COLUMNS[i].BYTES_PER_ELEMENT);
  for (const bytes of [shape, ...sizes]) at.push(at[at.length - 1] + padded(bytes));
  return at;
}

/** **`value` packed**: a JSON value, as `JSON.stringify` writes it. */
export function pack(value: unknown): Uint8Array {
  const columns: number[][] = COLUMNS.map(() => []);
  const shape = new TextEncoder().encode(JSON.stringify(value, (_key, x: unknown) => {
    if (typeof x !== "number") return x;
    const column = columnOf(x);
    columns[column].push(x);
    return column;
  }));
  const lengths = [shape.length, ...columns.map(({ length }) => length)];
  const at = layout(lengths);
  const buffer = new ArrayBuffer(at[at.length - 1]);
  new Uint32Array(buffer, 0, lengths.length).set(lengths);
  new Uint8Array(buffer).set(shape, at[0]);
  COLUMNS.forEach((Column, i) => new Column(buffer, at[i + 1], columns[i].length).set(columns[i]));
  return new Uint8Array(buffer);
}

/** **The value `bytes` pack** (`pack`). */
export function unpack(bytes: Uint8Array<ArrayBuffer>): unknown {
  // A column is read in place, so it must start on 8 bytes.
  const { buffer, byteOffset } = bytes.byteOffset % 8 === 0 ? bytes : bytes.slice();
  const [shape, ...lengths] = new Uint32Array(buffer, byteOffset, COLUMNS.length + 1);
  const at = layout([shape, ...lengths]).map((offset) => byteOffset + offset);
  const columns = COLUMNS.map((Column, i) => new Column(buffer, at[i + 1], lengths[i]));
  const next = COLUMNS.map(() => 0);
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

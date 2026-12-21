/**
 * **A list of like items as columns** (`columnsOf`), and the items read back one at a time
 * (`rowsOf`): what the fits read of the record (`matchupRows`, `statesOf`) held as a few typed arrays,
 * not as millions of objects. Numbers are a Float64Array, flags a Uint8Array, names a dictionary and
 * its codes, lists their offsets beside their items' columns, objects a column a key; a value
 * absent (null, undefined or a key missing) is kept as such, so an item comes back to the bit. A
 * list of unlike values is kept as it is. Columns concatenate (`joinColumns`) and take a column
 * more (`withColumns`), so a record's matchups are one list of each kind.
 */

/** How a value is absent where its column has a value a row: null, undefined, or its key missing from its object. */
const PRESENT = 0, NULL = 1, UNDEFINED = 2, MISSING = 3;

/** What sort of column `values` (absent ones aside) make. */
function sortOf(values) {
  let sort = null;
  for (const value of values) {
    if (value === null || value === undefined) continue;
    const one = typeof value === "number" ? "num" : typeof value === "boolean" ? "bool" : typeof value === "string" ? "str"
      : ArrayBuffer.isView(value) ? `typed:${value.constructor.name}` : Array.isArray(value) ? "list"
        : Object.getPrototypeOf(value) === Object.prototype ? "obj" : "any";
    if (sort === null) sort = one;
    else if (sort !== one) return "any";
  }
  return sort ?? "none";
}

/** How each of `values` is absent, or null where none is. */
function absentOf(values, missing) {
  let absent = null;
  values.forEach((value, i) => {
    const code = missing?.[i] ? MISSING : value === null ? NULL : value === undefined ? UNDEFINED : PRESENT;
    if (code !== PRESENT) (absent ??= new Uint8Array(values.length))[i] = code;
  });
  return absent;
}

/** **`values`, like items, as columns** (`missing[i]` where the i-th's key was missing from its object). */
export function columnsOf(values, missing = null) {
  const n = values.length, sort = sortOf(values), absent = absentOf(values, missing);
  if (sort === "none") return { sort, n, absent };
  if (sort === "any") return { sort, n, absent, values: [...values] };
  if (sort === "num") return { sort, n, absent, v: Float64Array.from(values, (one) => typeof one === "number" ? one : 0) };
  if (sort === "bool") return { sort, n, absent, v: Uint8Array.from(values, (one) => one === true ? 1 : 0) };
  if (sort === "str") {
    const dict = [], codes = new Map(), v = new Uint32Array(n);
    values.forEach((one, i) => {
      if (typeof one !== "string") return;
      if (!codes.has(one)) codes.set(one, dict.push(one) - 1);
      v[i] = codes.get(one);
    });
    return { sort, n, absent, dict, v };
  }
  if (sort.startsWith("typed:") || sort === "list") {
    const offsets = new Uint32Array(n + 1);
    values.forEach((one, i) => { offsets[i + 1] = offsets[i] + (one?.length ?? 0); });
    if (sort === "list") return { sort, n, absent, offsets, items: columnsOf(values.flatMap((one) => one ?? [])) };
    const Typed = globalThis[sort.slice(6)], v = new Typed(offsets[n]);
    values.forEach((one, i) => { if (one) v.set(one, offsets[i]); });
    return { sort, n, absent, offsets, v };
  }
  const keys = [...new Set(values.flatMap((one) => one ? Object.keys(one) : []))];
  const fields = Object.fromEntries(keys.map((key) => [key, columnsOf(values.map((one) => one?.[key]), values.map((one) => !one || !Object.hasOwn(one, key)))]));
  return { sort, n, absent, keys, fields };
}

/** **The i-th value of `column`**, as it was written. */
export function valueAt(column, i) {
  const absent = column.absent?.[i];
  if (absent === NULL) return null;
  if (absent === UNDEFINED || absent === MISSING) return undefined;
  switch (column.sort) {
    case "none": return undefined;
    case "any": return column.values[i];
    case "num": return column.v[i];
    case "bool": return column.v[i] === 1;
    case "str": return column.dict[column.v[i]];
    case "list": {
      const out = [];
      for (let j = column.offsets[i]; j < column.offsets[i + 1]; j++) out.push(valueAt(column.items, j));
      return out;
    }
    case "obj": {
      const out = {};
      for (const key of column.keys) if (column.fields[key].absent?.[i] !== MISSING) out[key] = valueAt(column.fields[key], i);
      return out;
    }
    default: return column.v.slice(column.offsets[i], column.offsets[i + 1]);
  }
}

/** A column of `n` values all of a key missing, for a list that had no such key. */
const missingOf = (n) => ({ sort: "none", n, absent: new Uint8Array(n).fill(MISSING) });

/** `parts`' absences end to end, or null where none has any. */
function joinedAbsent(parts) {
  if (!parts.some((one) => one.absent)) return null;
  const out = new Uint8Array(parts.reduce((sum, one) => sum + one.n, 0));
  let at = 0;
  for (const one of parts) { if (one.absent) out.set(one.absent, at); at += one.n; }
  return out;
}

/** Typed arrays end to end, of the first's kind. */
function joinedTyped(arrays) {
  const out = new arrays[0].constructor(arrays.reduce((sum, one) => sum + one.length, 0));
  let at = 0;
  for (const one of arrays) { out.set(one, at); at += one.length; }
  return out;
}

/** Offsets end to end, each part's shifted past the last. */
function joinedOffsets(parts) {
  const n = parts.reduce((sum, one) => sum + one.n, 0), out = new Uint32Array(n + 1);
  let at = 0, base = 0;
  for (const one of parts) {
    for (let i = 1; i <= one.n; i++) out[at + i] = base + one.offsets[i];
    at += one.n;
    base += one.offsets[one.n];
  }
  return out;
}

/** **Columns `parts` end to end, one list**: of unlike sorts, as plain values. */
export function joinColumns(parts) {
  const some = parts.filter((one) => one.n > 0), n = parts.reduce((sum, one) => sum + one.n, 0);
  if (!some.length) return parts[0] ?? columnsOf([]);
  const sorts = new Set(some.filter((one) => one.sort !== "none").map((one) => one.sort));
  const absent = joinedAbsent(some);
  if (sorts.size === 0) return { sort: "none", n, absent };
  const [sort] = sorts;
  if (sorts.size > 1 || sort === "any") return { sort: "any", n, absent, values: some.flatMap((one) => Array.from({ length: one.n }, (_, i) => valueAt(one, i))) };
  const filled = some.map((one) => one.sort === "none" ? { ...emptyOf(some.find((other) => other.sort !== "none"), one.n), absent: one.absent } : one);
  if (sort === "num" || sort === "bool") return { sort, n, absent, v: joinedTyped(filled.map((one) => one.v)) };
  if (sort === "str") {
    const dict = [], codes = new Map(), v = new Uint32Array(n);
    let at = 0;
    for (const one of filled) {
      const map = one.dict.map((word) => codes.has(word) ? codes.get(word) : codes.set(word, dict.push(word) - 1).get(word));
      for (let i = 0; i < one.n; i++) v[at + i] = map[one.v[i]] ?? 0;
      at += one.n;
    }
    return { sort, n, absent, dict, v };
  }
  if (sort === "list") return { sort, n, absent, offsets: joinedOffsets(filled), items: joinColumns(filled.map((one) => one.items)) };
  if (sort === "obj") {
    const keys = [...new Set(filled.flatMap((one) => one.keys))];
    return { sort, n, absent, keys, fields: Object.fromEntries(keys.map((key) => [key, joinColumns(filled.map((one) => one.fields[key] ?? missingOf(one.n)))])) };
  }
  return { sort, n, absent, offsets: joinedOffsets(filled), v: joinedTyped(filled.map((one) => one.v)) };
}

/** A column of `like`'s sort holding `n` values, all to be marked absent. */
function emptyOf(like, n) {
  if (like.sort === "none") return { sort: "none", n };
  if (like.sort === "any") return { sort: "any", n, values: new Array(n) };
  if (like.sort === "num") return { sort: "num", n, v: new Float64Array(n) };
  if (like.sort === "bool") return { sort: "bool", n, v: new Uint8Array(n) };
  if (like.sort === "str") return { sort: "str", n, dict: [], v: new Uint32Array(n) };
  if (like.sort === "list") return { sort: "list", n, offsets: new Uint32Array(n + 1), items: { ...emptyOf(like.items, 0) } };
  if (like.sort === "obj") return { sort: "obj", n, keys: [], fields: {} };
  return { sort: like.sort, n, offsets: new Uint32Array(n + 1), v: new like.v.constructor(0) };
}

/** **`value` `n` times, as a column**: as `columnsOf` makes it, the one value held once where it is a number, a flag or a name. */
export function sameColumn(value, n) {
  if (typeof value === "number") return { sort: "num", n, absent: null, v: new Float64Array(n).fill(value) };
  if (typeof value === "boolean") return { sort: "bool", n, absent: null, v: new Uint8Array(n).fill(value ? 1 : 0) };
  if (typeof value === "string") return { sort: "str", n, absent: null, dict: [value], v: new Uint32Array(n) };
  return columnsOf(new Array(n).fill(value));
}

/** **`column` (of objects) with the columns `more` in place of any of their keys**, as `{ ...item, ...more }` would make each. */
export function withColumns(column, more) {
  if (column.sort !== "obj") throw new Error(`withColumns: a column of objects, not ${column.sort}`);
  const keys = [...column.keys.filter((key) => !(key in more)), ...Object.keys(more)];
  return { ...column, keys, fields: { ...column.fields, ...more } };
}

/** **The values of `column` that `keep` marks** (1 a value kept), in their order, one column: no value made. */
export function keptColumns(column, keep) {
  const n = keep.reduce((sum, one) => sum + one, 0), absent = column.absent ? column.absent.filter((_, i) => keep[i]) : null;
  const { sort } = column;
  if (sort === "none") return { sort, n, absent };
  if (sort === "any") return { sort, n, absent, values: column.values.filter((_, i) => keep[i]) };
  if (sort === "num" || sort === "bool" || sort === "str") return { ...column, n, absent, v: column.v.filter((_, i) => keep[i]) };
  if (sort === "obj") return { ...column, n, absent, fields: Object.fromEntries(column.keys.map((key) => [key, keptColumns(column.fields[key], keep)])) };
  const offsets = new Uint32Array(n + 1), inner = new Uint8Array(column.offsets[column.n]);
  let at = 0;
  for (let i = 0; i < column.n; i++) if (keep[i]) {
    offsets[at + 1] = offsets[at] + column.offsets[i + 1] - column.offsets[i];
    inner.fill(1, column.offsets[i], column.offsets[i + 1]);
    at++;
  }
  return sort === "list" ? { sort, n, absent, offsets, items: keptColumns(column.items, inner) } : { sort, n, absent, offsets, v: column.v.filter((_, j) => inner[j]) };
}

/** Whether `key`, a property's name, is an index below `n`. */
const indexOf = (key, n) => {
  if (typeof key !== "string") return -1;
  const i = Number(key);
  return Number.isInteger(i) && i >= 0 && i < n && String(i) === key ? i : -1;
};

/**
 * **A list of like items read from their columns** (`columnsOf`): an array to whoever reads it,
 * its length theirs and its i-th made from them as it is reached and let go after, so every array
 * method, an index and a spread read it, and a list of millions holds its columns alone. It is
 * read only: one to change is copied (`[...rows]`).
 */
export function rowsOf(column) {
  const n = column.n;
  return new Proxy(new Array(n), {
    get(target, key, receiver) {
      const i = indexOf(key, n);
      return i >= 0 ? valueAt(column, i) : key === COLUMN ? column : Reflect.get(target, key, receiver);
    },
    has: (target, key) => indexOf(key, n) >= 0 || Reflect.has(target, key),
    getOwnPropertyDescriptor(target, key) {
      const i = indexOf(key, n);
      return i >= 0 ? { value: valueAt(column, i), writable: false, enumerable: true, configurable: true } : Reflect.getOwnPropertyDescriptor(target, key);
    },
    ownKeys: (target) => [...Array.from({ length: n }, (_, i) => String(i)), ...Reflect.ownKeys(target)],
    set() { throw new Error("rows read from columns are read only: copy them to change them"); },
    defineProperty() { throw new Error("rows read from columns are read only: copy them to change them"); },
  });
}

/** Where a list read from columns (`rowsOf`) gives them. */
export const COLUMN = Symbol("column");

/** **The columns of `list`**: those it is read from (`rowsOf`), or its items' own (`columnsOf`). */
export const columnsIn = (list) => list[COLUMN] ?? columnsOf(list);

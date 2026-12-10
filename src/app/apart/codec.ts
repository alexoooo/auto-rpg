/**
 * **Plain data as text, exactly**, for what crosses between threads where no structured copy can
 * be taken at once (a browser thread reads another's answer from shared memory): JSON, but each
 * number JSON cannot write (NaN, an infinity, negative zero) and each `undefined` written as a
 * tagged object, sparse arrays by their length and present indices, and repeated objects by their index
 * in this message. Offers often cite the same source for many estimates. A finite number's JSON is
 * its shortest exact form, so it reads back to the bit. Maps, sets and typed arrays are refused.
 */

/** Tags for the primitives JSON cannot express. */
type Tagged = { readonly $n: "NaN" | "Infinity" | "-Infinity" | "-0" } | { readonly $u: 1 };

const NAMED: Readonly<Record<string, number>> = Object.freeze({ NaN: NaN, Infinity: Infinity, "-Infinity": -Infinity, "-0": -0 });
const TAGS: readonly string[] = Object.freeze(["$n", "$u", "$r", "$o", "$a"]);

/** Whether `key` names an index of an array of `length`: a whole number from 0, written its one way. */
const isIndex = (key: string, length: number): boolean =>
  Number.isInteger(Number(key)) && String(Number(key)) === key && Number(key) >= 0 && Number(key) < length;

/** Encode a report, writing each object once in traversal order. */
export function encodeExact(value: unknown): string {
  const seen = new Map<object, number>();
  const tag = (one: unknown): unknown => {
    if (one === undefined) return { $u: 1 } satisfies Tagged;
    if (typeof one === "number") {
      if (Number.isNaN(one)) return { $n: "NaN" } satisfies Tagged;
      if (one === Infinity) return { $n: "Infinity" } satisfies Tagged;
      if (one === -Infinity) return { $n: "-Infinity" } satisfies Tagged;
      if (Object.is(one, -0)) return { $n: "-0" } satisfies Tagged;
      return one;
    }
    if (typeof one !== "object" || one === null) return one;
    const ref = seen.get(one);
    if (ref !== undefined) return { $r: ref };
    seen.set(one, seen.size);
    if (one instanceof Map || one instanceof Set || ArrayBuffer.isView(one)) {
      throw new Error("a map, a set or a typed array does not cross as text");
    }
    if (Array.isArray(one)) {
      for (let i = 0; i < one.length; i++) {
        if (Object.hasOwn(one, i)) continue;
        const present = Object.getOwnPropertyNames(one).filter(key => isIndex(key, one.length));
        return { $a: { length: one.length, entries: present.map(key => [Number(key), tag(one[Number(key)])]) } };
      }
      return one.map(tag);
    }
    const record = one as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length === 1 && TAGS.includes(keys[0]!)) return { $o: [[keys[0], tag(record[keys[0]!])]] };
    const out: Record<string, unknown> = Object.create(null);
    for (const key of keys) out[key] = tag(record[key]);
    return out;
  };
  return JSON.stringify(tag(value));
}

/** Restore tags and references in the graph JSON.parse already allocated. */
export function decodeExact(text: string): unknown {
  const seen: object[] = [];
  const untag = (one: unknown): unknown => {
    if (Array.isArray(one)) {
      seen.push(one);
      for (let i = 0; i < one.length; i++) one[i] = untag(one[i]);
      return one;
    }
    if (typeof one !== "object" || one === null) return one;
    const record = one as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length === 1) {
      if (keys[0] === "$n") return NAMED[record.$n as string];
      if (keys[0] === "$u") return undefined;
      if (keys[0] === "$r") return seen[record.$r as number];
      if (keys[0] === "$o") {
        const [[key, item]] = record.$o as [[string, unknown]];
        const out = { [key]: item };
        seen.push(out);
        out[key] = untag(item);
        return out;
      }
      if (keys[0] === "$a") {
        const sparse = record.$a as { readonly length: number; readonly entries: readonly (readonly [number, unknown])[] };
        const array = new Array<unknown>(sparse.length);
        seen.push(array);
        for (const [index, item] of sparse.entries) array[index] = untag(item);
        return array;
      }
    }
    seen.push(record);
    for (const key of keys) record[key] = untag(record[key]);
    return record;
  };
  return untag(JSON.parse(text));
}

/**
 * **A Mind config as the game names its settings today** (`renamedMind`). The Option Mind's
 * predictions and leaves were renamed to say what they are, the punch's small network became its
 * one, and a walk's navigator the body's one; a config written before then (a link, a fighter in the hub's record) names them as they
 * were, and is read under today's names.
 */

/**
 * Each predictions setting's name before it was renamed, and its name since (`MeasuredConfig`). Of
 * these only `walkArrivalTime` is a setting still; the others stay so that a fighter of the hub's
 * record, written under both, is one fighter.
 */
const PREDICTIONS: Readonly<Record<string, string>> = Object.freeze({
  brings: "optionLifeCorrection",
  goes: "foeMovement",
  falls: "fallRate",
  ground: "groundTryOutcome",
  walks: "walkArrivalTime",
  switches: "switchCost",
});

/** Each tree chooser leaf's kind before it was renamed, and its kind today (`LEAVES`). */
const LEAVES: Readonly<Record<string, string>> = Object.freeze({ fitted: "state-value", "fitted-when": "state-value-by-when" });

/** Whether `value`, a skill's config, asks its punch by name for the small network every punch steers by now. */
const asksSmall = (value: Readonly<Record<string, unknown>>): boolean => value.kind === "straight-punch" && value.steers === "small";

/** The setting `value` still says that the game no longer has, null where none: its punch's network (`asksSmall`), its walk's navigator. */
const goneFrom = (value: Readonly<Record<string, unknown>>): string | null =>
  asksSmall(value) ? "steers" : value.kind === "walk-to" && "navigation" in value ? "navigation" : null;

/** Whether `value` is a plain object, not an array. */
const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/**
 * `config` with every setting named as today: a `predictions` object's settings renamed
 * (`PREDICTIONS`), a tree chooser's `leaf` (`LEAVES`), a setting that went left unsaid
 * (`goneFrom`), wherever in the tree they are; `config` itself where it names none as they were.
 */
export function renamedMind<T>(config: T): T {
  const walk = (value: unknown, key: string | null): unknown => {
    if (Array.isArray(value)) {
      const items = value.map((item) => walk(item, null));
      return items.some((item, k) => item !== value[k]) ? items : value;
    }
    if (!isObject(value)) return value;
    const gone = goneFrom(value);
    const named = Object.entries(value).filter(([name]) => name !== gone);
    let changed = gone !== null;
    const entries = named.map(([name, inner]) => {
      const renamed = key === "predictions" ? PREDICTIONS[name] ?? name : name;
      const walked = name === "leaf" && value.kind === "tree" && typeof inner === "string" ? LEAVES[inner] ?? inner : walk(inner, name);
      if (renamed !== name || walked !== inner) changed = true;
      return [renamed, walked] as const;
    });
    return changed ? Object.fromEntries(entries) : value;
  };
  return walk(config, null) as T;
}

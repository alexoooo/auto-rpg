/**
 * **A Mind config as the game names its settings today** (`renamedMind`). The Option Mind's
 * predictions and leaves were renamed to say what they are, the punch's small network became its
 * one, a walk's navigator and gaits the body's, its slowing for a fallen body as it comes near it
 * its only one, some ways of the ground went, and the club's two strikes became one swing's
 * variations; a config written before then (a link, a fighter in the hub's record) names them as
 * they were, and is read under today's names.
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

/** A walk's settings the game no longer has: its navigator, how it slows for a fallen body, and a gait of its own beside its body's. */
const WALK_GONE: readonly string[] = Object.freeze(["navigation", "fallen", "gait"]);

/** The settings `value` still says that the game no longer has: its punch's network (`asksSmall`), its walk's (`WALK_GONE`). */
const goneFrom = (value: Readonly<Record<string, unknown>>): readonly string[] =>
  asksSmall(value) ? ["steers"] : value.kind === "walk-to" ? WALK_GONE.filter((name) => name in value) : [];

/** The club's two strikes by their kinds before they were one, and the variation of the club swing each is. */
const CLUB_SWINGS: Readonly<Record<string, string>> = Object.freeze({ bonk: "head", "club-blow": "trunk" });

/** `value`, a skill's config or an Option's, under today's kind where it is one of the club's (`CLUB_SWINGS`); itself where not. */
function clubNamed(value: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  const kind = typeof value.kind === "string" ? value.kind : "";
  const skill = CLUB_SWINGS[kind];
  if (skill !== undefined) return { ...value, kind: "club-swing", variation: skill };
  const option = kind.startsWith("strike-") ? CLUB_SWINGS[kind.slice("strike-".length)] : undefined;
  return option === undefined ? value : { ...value, kind: `strike-club-swing-${option}` };
}

/** `options` with the club's two strikes side by side, the trunk's first, as the strikes are listed now; itself where it has not both. */
function clubsTogether(options: readonly unknown[]): readonly unknown[] {
  const head = options.findIndex((one) => isObject(one) && one.kind === "strike-bonk");
  const trunk = options.findIndex((one) => isObject(one) && one.kind === "strike-club-blow");
  if (head < 0 || trunk < 0) return options;
  return options.flatMap((one, k) => k === trunk ? [one, options[head]] : k === head ? [] : [one]);
}

/** Whether `value` is a plain object, not an array. */
const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/** The Options, and the ways off the ground an Option ran, that the game no longer has, by kind. */
const OPTIONS_GONE: readonly unknown[] = Object.freeze(["reposition", "regaining", "landing"]);
const TECHNIQUES_GONE: readonly unknown[] = Object.freeze(["roll", "roll-back", "staged-down", "sit-back"]);

/** Whether `option`, one of a Mind's list, is one the game no longer has (`OPTIONS_GONE`, `TECHNIQUES_GONE`). */
const optionGone = (option: unknown): boolean => {
  if (!isObject(option)) return false;
  return OPTIONS_GONE.includes(option.kind) || isObject(option.skill) && TECHNIQUES_GONE.includes(option.skill.kind);
};

/**
 * `config` with every setting named as today: a `predictions` object's settings renamed
 * (`PREDICTIONS`), a tree chooser's `leaf` (`LEAVES`), a setting that went left unsaid
 * (`goneFrom`), an Option that went off its list (`optionGone`) and the club's two strikes the club swing's
 * (`clubNamed`), wherever in the tree they are;
 * `config` itself where it names none as they were.
 */
export function renamedMind<T>(config: T): T {
  const walk = (value: unknown, key: string | null): unknown => {
    if (Array.isArray(value)) {
      const kept = key === "options" ? clubsTogether(value.filter((item) => !optionGone(item))) : value;
      const items = kept.map((item) => walk(item, null));
      return items.length < value.length || items.some((item, k) => item !== value[k]) ? items : value;
    }
    if (!isObject(value)) return value;
    const today = clubNamed(value);
    const gone = goneFrom(today);
    const named = Object.entries(today).filter(([name]) => !gone.includes(name));
    let changed = gone.length > 0 || today !== value;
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

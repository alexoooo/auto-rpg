import type { BodySpec } from "../core/bodies/spec/body.ts";
// The walk of a tree of parts, and what is read and copied of one by it. Each is given the lookup of the parts the tree may name.
import type { PartLookup } from "./lookup.ts";
import type { Part, PartConfig, Requirement, Slot, Supplied } from "./parts.ts";

/** **Where a part is in a tree's config**: each step a key, or an index in a list. */
export type ConfigPath = readonly (string | number)[];

/**
 * **One place a part's config holds other parts**: a slot of it, or a part it declares outside
 * its slots (`Part.children`), which is given a slot of its own here, named by where it is, so
 * that every place reads alike.
 */
export interface Place {
  readonly slot: Slot;
  /** Where the place is in the part's config. */
  readonly path: ConfigPath;
  /** What it holds, as the config has it and unchecked: none, one, or a list's entries. */
  readonly parts: readonly unknown[];
}

/** What `config` has under `slot`'s key, as it is and unchecked. */
export const slotValue = (config: PartConfig, slot: Slot): unknown => (config as PartConfig & Record<string, unknown>)[slot.key];

/** **Every place `config` of `part` holds other parts** (`Place`): its slots, in order, then what it declares outside them. */
export function placesOf(part: Part, config: PartConfig): readonly Place[] {
  const slots = part.slots.map((slot): Place => {
    const value = slotValue(config, slot);
    const none = value == null;
    if (!slot.many) return { slot, path: [slot.key], parts: none ? [] : [value] };
    const listed = none && slot.optional ? [] : Array.isArray(value) ? value : [value];
    return { slot, path: [slot.key], parts: listed };
  });
  const declared = (part.children?.(config) ?? []).map((child): Place => {
    const key = child.path.join(".");
    const picked = child.picked ? { skills: true } : {};
    const slot: Slot = { key, label: key, role: child.role, many: false, optional: child.picked === true, ...picked };
    return { slot, path: child.path, parts: [child.config] };
  });
  return [...slots, ...declared];
}

/**
 * **What each empty slot of `config` runs**, as a part says it (`Part.supplies`): for each of
 * `slots` that `config` holds nothing in, the part `defaults` has under the slot's key.
 */
export function whenEmpty(slots: readonly Slot[], config: PartConfig, defaults: Readonly<Record<string, PartConfig>>): readonly Supplied[] {
  return slots.flatMap((slot) => {
    const one = defaults[slot.key];
    return one !== undefined && slotValue(config, slot) == null ? [{ role: slot.role, config: one, slot: slot.key }] : [];
  });
}

/**
 * **What `slot` of `part` runs where a config like `config` holds nothing in it** (`Supplied.slot`), in order; none where it runs nothing.
 */
export function emptyRuns(parts: PartLookup, part: Part, config: PartConfig, slot: Slot): readonly PartConfig[] {
  return (part.supplies?.({ ...config, [slot.key]: null }, parts) ?? []).filter((one) => one.slot === slot.key).map((one) => one.config);
}

/**
 * **How a part is held**, which says what a body it does not fit (`Part.fits`) makes of it. One
 * its holder's config names (`said`) refuses that body. A skill in a slot of one (`Slot.skills`)
 * is left out on it with its holder (`leftOut`). One its holder picks among by the body (`picked`:
 * a skill in an optional slot, or a picked child, `Child.picked`) is passed over alone. One its
 * holder runs though its config does not say it (`supplied`, `Part.supplies`) is its holder's to
 * answer for.
 */
export type Holding = "said" | "skill" | "picked" | "supplied";

/** How a part in `slot` is held (`Holding`); the root, in none, is said. */
export function slotHolding(slot: Slot | undefined): Holding {
  if (!slot?.skills) return "said";
  return slot.optional ? "picked" : "skill";
}

/** How the part a walk has come to is held (`Holding`): by its slot, or supplied where its config does not say it. */
export function holdingOf(at: PartAt): Holding {
  return at.path === null ? "supplied" : slotHolding(at.slot);
}

/**
 * **Whether a part is left out on a body of `spec`**: a skill it holds (`Holding`) is one the
 * body cannot use (`Part.fits`). It is left out with all it holds, and that is no refusal of the
 * tree it is in.
 */
export function leftOut(parts: PartLookup, part: Part, config: PartConfig, spec: BodySpec): boolean {
  return placesOf(part, config).some(({ slot, parts: placed }) => slotHolding(slot) === "skill" && placed.some((child) => {
    const skill: Part | null = parts.find(slot.role, child);
    return skill !== null && skill.fits(spec, child as PartConfig, parts) !== null;
  }));
}

/** The part `config` names, whatever its role; a thrown error for a kind no part has, read from a save or a link. */
export function partOf(parts: PartLookup, config: PartConfig): Part {
  const part = parts.any(config);
  if (!part) throw new Error(`no part of kind ${JSON.stringify(config.kind)}`);
  return part;
}

/** **A part a walk has come to** (`eachPart`). */
export interface PartAt {
  /** The slot holding this part, absent for the root and implicit supplies. */
  readonly slot?: Slot;
  readonly part: Part;
  readonly config: PartConfig;
  /**
   * Where it is in the root's config; null where the config does not say it: a part supplies it (`Part.supplies`), or something above it.
   */
  readonly path: ConfigPath | null;
  /**
   * Where it is, as a fault names it: its path with dots (`options.0.skill`), one a part supplies
   * named by its slot or its role (`implicit gait`); empty at the root.
   */
  readonly at: string;
}

/** What a visit says of the walk from here: go on (nothing), `skip` what this part holds, or `stop` the walk. */
export type Walk = void | "skip" | "stop";

/**
 * **Visits every part of the tree `config` roots**, whatever its role, each before what it holds:
 * what its slots hold, in order, what it declares outside them (`placesOf`), then what it runs that
 * its config does not say (`Part.supplies`), each of those with a null path, and all below it. A
 * visit that reads only what the config says skips a null path. What a slot holds that is no part
 * of the slot's role is passed over: the tree's faults say so (`treeFaults`).
 */
export function eachPart(parts: PartLookup, config: PartConfig, visit: (at: PartAt) => Walk): void {
  const walk = (part: Part, config: PartConfig, path: ConfigPath | null, at: string, slot?: Slot): boolean => {
    const said = visit({ part, config, path, at, slot });
    if (said === "stop") return true;
    if (said === "skip") return false;
    for (const { slot, path: place, parts: placed } of placesOf(part, config)) {
      const below = at ? `${at}.${slot.key}` : slot.key;
      const under = path === null ? null : [...path, ...place];
      for (const [i, child] of placed.entries()) {
        const found: Part | null = parts.find(slot.role, child);
        if (!found) continue;
        const childPath = under && slot.many ? [...under, i] : under;
        const childAt = slot.many ? `${below}.${i}` : below;
        if (walk(found, child as PartConfig, childPath, childAt, slot)) return true;
      }
    }
    for (const one of part.supplies?.(config, parts) ?? []) {
      const found: Part | null = parts.find(one.role, one.config);
      const key = one.slot ?? `implicit ${one.role}`;
      if (found && walk(found, one.config, null, at ? `${at}.${key}` : key)) return true;
    }
    return false;
  };
  walk(partOf(parts, config), config, [], "");
}

/**
 * **What the tree `config` roots requires of its body's motor** (`Part.requires`), each once: of
 * every part in it, a part left out on a body of `spec` (`leftOut`) passed over with what it
 * holds. Of the parts a part supplies (`Part.supplies`), those the body fits: a part picks among
 * them by the body.
 */
export function partRequirements(parts: PartLookup, config: PartConfig, spec: BodySpec): readonly Requirement[] {
  const found = new Set<Requirement>();
  eachPart(parts, config, (at) => {
    const { part, config } = at;
    if (leftOut(parts, part, config, spec)) return "skip";
    const holding = holdingOf(at);
    const chosen = holding === "picked" || holding === "supplied";
    if (chosen && part.fits(spec, config, parts) !== null) return "skip";
    for (const requirement of part.requires ?? []) found.add(requirement);
    return undefined;
  });
  return [...found];
}

/**
 * The keys of `config` outside its part's stated keys (`Part.keys`), and those of its research
 * tuning outside the part's (`Part.tuning`); a part that states no keys has that fault.
 */
function unknownSettings(part: Part, config: PartConfig): readonly string[] {
  const tuning = part.tuning ?? [];
  const known: unknown = part.keys;
  if (typeof known !== "object" || known === null) return [`${part.label} states none of its keys (Part.keys)`];
  const given = (config as { tuning?: unknown }).tuning;
  const tuned = part.tuning && typeof given === "object" && given !== null;
  const strayTuning = tuned ? Object.keys(given).filter((key) => !tuning.includes(key)) : [];
  return [
    ...Object.keys(config).filter((key) => !Object.hasOwn(known as object, key)).map((key) => `${part.label} has no setting ${key}`),
    ...strayTuning.map((key) => `${part.label} has no tuning ${key}`),
  ];
}

/** What is wrong with each setting of `config` on its own (`PartField.fault`), each a sentence prefixed with its key. */
export function settingFaults(part: Part, config: PartConfig, parts: PartLookup): readonly string[] {
  return part.fields.flatMap((field) => {
    const fault = field.fault(config, parts);
    return fault === null ? [] : [`${field.key}: ${fault}`];
  });
}

/** What `treeValidation` finds: whether every place in the tree holds parts of its role, and each fault. */
export interface TreeValidation {
  readonly formed: boolean;
  readonly faults: readonly string[];
}

/**
 * **What is wrong with the tree `config` roots**, each a sentence prefixed with where it is under
 * `at` (`options.0: `): a part's own faults first (a key it has no setting for, each setting's
 * check, `settingFaults`, then its part's), then each place it holds parts. What is no
 * part, a part of another role, or nothing where one is needed is a fault, and the tree is then
 * not `formed`: a part's own faults (`Part.faults`) are read only once every place below it holds
 * parts of its role, so its checks may read them.
 */
export function treeValidation(parts: PartLookup, config: PartConfig, at: string): TreeValidation {
  const where = (fault: string, path = at) => path ? `${path}: ${fault}` : fault;
  const kind = (value: unknown) => `no part of kind ${JSON.stringify((value as { kind?: unknown } | null)?.kind)}`;
  const part = parts.any(config);
  if (!part) return { formed: false, faults: [where(kind(config))] };
  const below: string[] = [];
  let formed = true;
  for (const { slot, parts: placed } of placesOf(part, config)) {
    const value = slotValue(config, slot);
    const path = at ? `${at}.${slot.key}` : slot.key;
    if (slot.many && !(value == null && slot.optional) && !Array.isArray(value)) {
      formed = false;
      below.push(where(`a list of ${slot.role} parts`, path));
      continue;
    }
    if (!slot.many && placed.length === 0 && !slot.optional) {
      formed = false;
      below.push(where(`a ${slot.role} part is needed`, path));
      continue;
    }
    placed.forEach((child, i) => {
      const here = slot.many ? `${path}.${i}` : path;
      const found = parts.any(child);
      if (!found) {
        formed = false;
        below.push(where(kind(child), here));
      }
      else if (found.role !== slot.role) {
        formed = false;
        below.push(where(`a ${found.role} part cannot go where a ${slot.role} part goes`, here));
      }
      else {
        const checked = treeValidation(parts, child as PartConfig, here);
        formed = formed && checked.formed;
        below.push(...checked.faults);
      }
    });
  }
  const own = [
    ...unknownSettings(part, config),
    ...settingFaults(part, config, parts),
    ...(formed ? part.faults(config, parts) : []),
  ];
  return { formed, faults: [...own.map((fault) => where(fault)), ...below] };
}

/**
 * **Why a body of `spec` cannot carry out what the tree `config` roots commands**, prefixed with
 * where under `at` (`options.0: `), or null where it can: the first part that refuses it
 * (`Part.fits`). A skill the body cannot use is no refusal: the part that holds it is left out
 * (`leftOut`), what else it holds unread. What a part supplies (`Part.supplies`) is its own to
 * answer for, in its `fits`.
 */
export function fitRefusal(parts: PartLookup, spec: BodySpec, config: PartConfig, at = ""): string | null {
  let refusal: string | null = null;
  eachPart(parts, config, (here) => {
    const { part, config: one, at: below } = here;
    const holding = holdingOf(here);
    if (holding === "supplied") return "skip";
    const own = part.fits(spec, one, parts);
    const where = at && below ? `${at}.${below}` : at || below;
    if (holding === "picked" && own !== null) return "skip";
    if (own !== null) {
      refusal = where ? `${where}: ${own}` : own;
      return "stop";
    }
    return leftOut(parts, part, one, spec) ? "skip" : undefined;
  });
  return refusal;
}

/** **The tree `config` roots with every part's `tuning` left out**, a copy: what a person's settings are, and what a link carries. */
export function withoutTuning<C extends PartConfig>(parts: PartLookup, config: C): C {
  const { tuning: _, ...rest } = config as C & { tuning?: unknown };
  const part = partOf(parts, config);
  const stripped = (value: unknown): unknown => parts.any(value) ? withoutTuning(parts, value as PartConfig) : value;
  let out: Record<string, unknown> = rest;
  for (const slot of part.slots) {
    const value = out[slot.key];
    if (Array.isArray(value)) out[slot.key] = value.map((child) => stripped(child));
    else if (parts.any(value)) out[slot.key] = stripped(value);
  }
  const stripAt = (value: unknown, path: ConfigPath, index: number): unknown => {
    if (!value || typeof value !== "object" || !Object.hasOwn(value, path[index]!)) return value;
    const key = path[index]!;
    const before = (value as Record<string | number, unknown>)[key];
    const next = index + 1 === path.length ? stripped(before) : stripAt(before, path, index + 1);
    if (next === before) return value;
    return Array.isArray(value) ? value.map((child, i) => i === key ? next : child) : { ...value, [key]: next };
  };
  for (const child of part.children?.(config) ?? []) if (child.path.length) out = stripAt(out, child.path, 0) as Record<string, unknown>;
  return out as C;
}

/**
 * **The tree `config` roots with what is at `path` replaced by `value`** (null removes a list's
 * entry), a copy: `path` is dot-separated, each step a slot of the part it is in (`Part.slots`) or a
 * key it states (`Part.keys`), in a list an index or an entry's name or kind, and in plain data a
 * key it has. A slot the config leaves empty is walked into as what its part supplies there
 * (`Part.supplies`), the default a person is shown. A thrown error names the step that matches
 * nothing, with what does.
 */
export function replacedAt<C extends PartConfig>(parts: PartLookup, config: C, path: string, value: unknown): C {
  const steps = path.split(".");
  /** What a step in a config of `part` may be: its slots and stated keys, beside its kind. */
  const keysOf = (part: Part): string[] => {
    const keys = new Set([...part.slots.map((slot) => slot.key), ...Object.keys(part.keys ?? {})]);
    return [...keys].filter((key) => key !== "kind");
  };
  /** What `at`, a config of `part`, holds at `key`: what it says, or where it holds nothing what its part runs there (`emptyRuns`). */
  const placedAt = (part: Part | null, at: PartConfig & Record<string, unknown>, key: string): unknown => {
    const slot = part?.slots.find((one) => one.key === key);
    if (at[key] != null || !slot) return at[key];
    const runs = emptyRuns(parts, part!, at, slot);
    return slot.many ? runs : runs[0];
  };
  const walk = (at: unknown, k: number, holder: string): unknown => {
    const step = steps[k]!;
    const last = k === steps.length - 1;
    if (Array.isArray(at)) {
      const i = /^\d+$/.test(step) ? Number(step) : at.findIndex((one) => one?.name === step || one?.kind === step);
      if (i < 0 || i >= at.length) {
        const entries = at.map((one, j) => one?.name ?? one?.kind ?? j).join(", ");
        throw new Error(`${holder} has no entry ${step}: ${entries}`);
      }
      const copy = [...at];
      if (last && value === null) copy.splice(i, 1);
      else copy[i] = last ? value : walk(at[i], k + 1, `${holder}.${step}`);
      return copy;
    }
    if (typeof at !== "object" || at === null) throw new Error(`${holder} holds nothing to read ${step} in`);
    const part = parts.any(at);
    const open = part ? keysOf(part) : Object.keys(at);
    if (!open.includes(step)) throw new Error(`${holder} has no slot or setting ${step}: ${open.join(", ")}`);
    if (last) return { ...at, [step]: value };
    const below = placedAt(part ?? null, at as PartConfig & Record<string, unknown>, step);
    return { ...at, [step]: walk(below, k + 1, `${holder}.${step}`) };
  };
  return walk(config, 0, config.kind) as C;
}

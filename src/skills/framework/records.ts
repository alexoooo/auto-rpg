import type { DataLoader } from "../../core/data/store.ts";
import type { BodySpec } from "../../core/bodies/spec/body.ts";
import type { Network } from "../../core/math/learning/recovery-network.ts";
import { networksJoined } from "../../core/math/learning/stored-networks.ts";

/**
 * **A skill's record for one body**: the settings it was tuned to on that body, whole, and how
 * they were made (`made`: the run that wrote them). A skill whose settings are its body's reads
 * every body's records as mind data (`dataOf`, by model), and knows the bodies with one before
 * they load (its `.meta.json`): a body with none does not use the skill and says so
 * (`recordFault`), and an experiment's research `tuning` sets settings over its body's, all of
 * them where it has none. A mind carries none of a skill's settings; a new body is rows, written by
 * the run that tuned the skill on it (`research/skills/skill-records.mjs`).
 */
export interface SkillRecord<S> {
  readonly made: string;
  readonly settings: S;
}

/** Every body's record of one skill, by model. */
export type SkillRecords<S> = Readonly<Record<string, SkillRecord<S>>>;

/**
 * A config of a skill tuned per body: an experiment's research `tuning` over its body's settings,
 * and, for a skill a network steers, the `network` played in place of its record's (an actor
 * trained and not yet written), never a setting.
 */
export interface Tuned<S> {
  readonly tuning?: Partial<S> & { readonly network?: Network };
}

/** What a skill has no record for of a body, as its refusal names it (`man`, `man with a wooden club`); null where it has one. */
export type Untuned = (spec: BodySpec) => string | null;

/** `Untuned` for a skill recorded on `bodies`, whatever they hold. */
export const tunedOn = (bodies: readonly string[]): Untuned => ({ model }) => bodies.includes(model) ? null : model;

/**
 * A part's `fits` for a skill tuned per body (`SkillRecord`): why a body has no `skill` under a config, or null: no record of
 * its own (`untuned`) and no whole research tuning in its place (`whole`).
 */
export function recordFault<T>(
  skill: string,
  untuned: Untuned,
  whole: (tuning: T) => boolean,
): (spec: BodySpec, config: { readonly tuning?: T }) => string | null {
  return (spec, config) => {
    const what = untuned(spec);
    return what === null || config.tuning !== undefined && whole(config.tuning) ? null : `the ${skill} is not tuned for ${what}`;
  };
}

/** The settings a skill is played with: its `record`'s, with `config`'s research tuning over them. */
export function tunedSettings<S>(record: SkillRecord<S> | undefined, config: Tuned<S>): S {
  const { network: _network, ...tuning } = config.tuning ?? {};
  return { ...record?.settings, ...tuning } as S;
}

/** The network that steers a skill: its record's, or under a research tuning only the one the tuning names (`network`). */
export const tunedNetwork = (record: { readonly network?: Network | null } | undefined, config: Tuned<unknown>): Network | null =>
  config.tuning === undefined ? record?.network ?? null : config.tuning.network ?? null;

/** `body`'s row of per-body records `data`, or null where it has none. */
export const bodyRecord = (data: unknown, body: string): unknown => (data as Readonly<Record<string, unknown>>)[body] ?? null;

/** A per-body record loader whose identity is the selected body's row (`bodyRecord`). */
export function bodyRecords(load: () => Promise<unknown>): DataLoader {
  return Object.assign(load, { identity: bodyRecord });
}

/** `bodyRecords` of a skill networks steer: its settings and, stored apart, its `networks` (`networksJoined`). */
export function steeredRecords(settings: () => Promise<unknown>, networks: () => Promise<unknown>): DataLoader {
  return bodyRecords(async () => networksJoined(...await Promise.all([settings(), networks()])));
}

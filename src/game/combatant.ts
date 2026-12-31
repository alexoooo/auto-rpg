import { replayedBody } from "../minds/seat/replay.ts";
import type { MindWiring } from "../minds/catalog/controller.ts";
import { buildBody } from "../core/bodies/build/build-body.ts";
import type { AssistCeiling } from "../core/bodies/assist.ts";
import type { MindConfig } from "../minds/catalog/config.ts";
import { builtAngles, createMind, type Minded } from "../minds/seat/create-mind.ts";
import { solidSenses, type SolidSense } from "../core/bodies/object-senses.ts";
import type { Senses } from "../core/bodies/senses.ts";
import type { SensesHub } from "../core/world/senses.ts";
import { sheetLog, type SheetLog } from "../minds/seat/sheets.ts";
import type { PhysicalBody } from "../minds/seat/physical-body.ts";
import type { Fighter } from "../combat/blows.ts";
import { createPool, type Pool } from "../combat/pool.ts";
import { steadinessCeiling, steadinessPercent, type Rulebook } from "../combat/rulebook.ts";
import type { BodySpec } from "../core/bodies/spec/body.ts";
import type { Vec3 } from "../core/quantity.ts";
import type { World } from "../core/world/world.ts";
import { cos, sin } from "../core/math/real.ts";
import { recordingIdentity, requireRecordingIdentity, type RecordingIdentity } from "../core/world/recording.ts";
import type { Catalog } from "../minds/catalog/catalog.ts";

/** **What a fight enlists a body with**: who it is, its body, where it stands, and what drives it. */
export interface Enlistment extends Pick<MindWiring, "name" | "orders" | "contactIdentity" | "seed" | "phase" | "experiment"> {
  readonly id: string;
  readonly side: string;
  /** Its body, with what it holds (`armedWith`). */
  readonly spec: BodySpec;
  /** Where its root stands, world. */
  readonly at: Vec3;
  /** Initial yaw in world space; zero faces +z. */
  readonly heading?: number;
  /** How it is turned as it is built, xyzw, in place of upright toward `heading`. */
  readonly rotation?: readonly [number, number, number, number];
  readonly rules: Rulebook;
  /** The fight's senses, which carry it (`SensesHub.add`). */
  readonly senses: SensesHub;
  /** Detached collision geometry its senses are granted; a provider refreshes doors or other changing solids. */
  readonly solids?: readonly SolidSense[] | (() => readonly SolidSense[]);
  /** Whether it is out of the fight, asked once a step for what it and the others sense. */
  out(): boolean;
  /** Whether others go through it (`BodySense.passable`), asked with that; never, unless given. */
  passable?(): boolean;
  readonly mind: MindConfig;
  /** The catalog its mind is made from (`Catalog`): the game's, or the toolkit's for the core's own tasks. */
  readonly catalog: Catalog;
  /** Its steadiness, per cent of its weight, in place of its character's (`AttributeSpec.steadiness`). */
  readonly steadiness?: number;
  /** Whether its mind's order sheets are written down (`SheetLog`); not unless asked. */
  readonly record?: boolean;
  /** Order sheets to play in place of its mind (`replayedBody`): its mind is not made. */
  readonly replay?: SheetLog;
  /** The host's immutable content fingerprint and complete fight recipe, required for persisted sheets. */
  readonly recording?: { readonly build: string; readonly context: unknown };
  /** What a per cent of steadiness is, in place of the rulebook's (`steadinessPercent`). */
  readonly percent?: AssistCeiling;
  /** Its life as the fight counts it, from its pool, as the senses show it: its pool's bar (`Pool.bar`) unless given. */
  life?(pool: Pool): number;
}

/** A body in a fight under its mind: what the blows read (`Fighter`), the mind, the config it was made from, and the body it drives. */
export interface Combatant extends Fighter {
  /** Detached perception used by identity-based orders and inspection. */
  senses(): Senses;
  readonly minded: Minded;
  /** The config its mind was made from: what an inspector shows of it (`mindInspector`). */
  readonly mind: MindConfig;
  readonly body: PhysicalBody;
  /** Its order sheets, as written or as played; null unless it was asked to record or replay. */
  readonly sheets: SheetLog | null;
}

/** The complete recording grant can be checked before a body or a world hook is installed. */
export function combatantRecordingIdentity(
  world: Pick<World, "hz" | "actuation" | "delay"> & {
    readonly physics: Pick<World["physics"], "engine" | "revision" | "gravity">;
  },
  enlisting: Pick<Enlistment, "id" | "side" | "spec" | "at" | "heading" | "rotation" | "rules" | "steadiness" | "percent" | "recording">,
): RecordingIdentity {
  const { id, side, spec, rules } = enlisting;
  const heading = enlisting.heading ?? 0;
  if (!Number.isFinite(heading)) throw new Error("invalid combatant heading");
  const assist = steadinessCeiling(enlisting.steadiness ?? spec.attributes.steadiness.value, enlisting.percent ?? steadinessPercent(rules));
  return recordingIdentity(enlisting.recording?.build ?? "", "muscle-sheets/1", {
    context: enlisting.recording?.context,
    id,
    side,
    at: enlisting.at,
    heading,
    ...(enlisting.rotation ? { rotation: enlisting.rotation } : {}),
    assist,
    body: JSON.parse(JSON.stringify(spec, (key, value: unknown) => key === "provenance" ? undefined : value)) as unknown,
    engine: world.physics.engine,
    revision: world.physics.revision,
    hz: world.hz,
    gravity: world.physics.gravity,
    actuation: world.actuation,
    delay: world.delay,
  });
}

/**
 * **One combatant**: its body built where it stands, in the posture its mind holds (`builtAngles`),
 * its pool under the fight's rules, carried by the fight's senses, and under the mind its config
 * makes, with the assist its steadiness gives, or played from its order sheets with no mind
 * (`replayedBody`). Every fight enlists its bodies here, in this order.
 */
export function enlist(world: World, enlisting: Enlistment): Combatant {
  const { id, side, spec, rules, mind } = enlisting;
  const heading = enlisting.heading ?? 0;
  if (!Number.isFinite(heading)) throw new Error("invalid combatant heading");
  const assist = steadinessCeiling(enlisting.steadiness ?? spec.attributes.steadiness.value, enlisting.percent ?? steadinessPercent(rules));
  const identity = enlisting.record || enlisting.replay ? combatantRecordingIdentity(world, enlisting) : null;
  if (enlisting.replay) requireRecordingIdentity(enlisting.replay.identity, identity!);
  const rotation = enlisting.rotation ?? (heading ? [0, sin(heading / 2), 0, cos(heading / 2)] as const : null);
  const built = buildBody(spec, world, { position: enlisting.at, joints: builtAngles(enlisting.catalog, spec, mind),
    ...(rotation ? { rotation } : {}) });
  let completed = false;
  let carried = false;
  try {
  const pool = createPool(spec, rules);
  // The mind is made after the senses carry its body; it is asked whether the body is down from the first step.
  let minded: Minded | null = null;
  const sensed = { id, side, built, out: enlisting.out,
    passable: () => enlisting.passable?.() ?? false, down: () => minded?.body.down ?? false,
    life: enlisting.life ? () => enlisting.life!(pool) : () => pool.bar() };
  let source: readonly SolidSense[] | undefined;
  let granted: readonly SolidSense[] | undefined;
  if (enlisting.solids) Object.defineProperty(sensed, "solids", { enumerable: true, get() {
    const current = typeof enlisting.solids === "function" ? enlisting.solids() : enlisting.solids;
    if (current !== source) {
      source = current;
      granted = current ? solidSenses(current) : undefined;
    }
    return granted;
  } });
  const senses = enlisting.senses.add(sensed);
  carried = true;
  const sheets = enlisting.replay ?? (enlisting.record ? sheetLog(identity!) : null);
  minded = enlisting.replay
    ? { kind: "replay", body: replayedBody(built, world, enlisting.replay, { identity: identity!, senses, assist }), state: {} }
    : createMind(enlisting.catalog, built, world, mind, {
      name: enlisting.name, senses, assist, orders: enlisting.orders, rules,
      ...(enlisting.contactIdentity ? { contactIdentity: enlisting.contactIdentity } : {}),
      ...(enlisting.seed !== undefined ? { seed: enlisting.seed } : {}),
      ...(enlisting.phase !== undefined ? { phase: enlisting.phase } : {}),
      ...(enlisting.experiment ? { experiment: enlisting.experiment } : {}),
    }, sheets ?? undefined);
  completed = true;
  return { id, side, built, pool, minded, mind, senses, body: minded.body, muscles: minded.body.muscles, sheets };
  } finally {
    if (!completed) {
      if (carried) enlisting.senses.remove(id);
      built.dispose();
    }
  }
}

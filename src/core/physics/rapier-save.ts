import type RAPIER from "@dimforge/rapier3d-simd-compat";
import type { Link, RapierBody } from "./rapier.ts";

/**
 * **A Rapier world's save**: its layout, the digest that names the world it was made in, and the
 * checks a load makes before it takes one. What a save holds and why is said where the world is
 * made (`src/core/physics/rapier.ts`).
 */
type Rapier = typeof RAPIER;

/** A body's saved numbers: its position, turn and its place among the next step's force resets. */
const SAVED_BODY = 8;
/**
 * A save's header, in doubles: its version (`SAVE_VERSION`), the body count, the grip count, the
 * anatomical joint count and the world's digest.
 */
const HEADER = 5;
const SAVE_VERSION = -6;
/** The bytes of a double. */
const DOUBLE = 8;

/** A 53-bit digest of `text` (cyrb53): exact in a double, and the same in every engine. */
function digest(text: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * **What a world holds**, each thing as it was asked for, in the order made: every body's shapes,
 * mass and materials, every joint's frames and every grip slot by the bodies they join, every
 * fixed collider. A save names its world by their digest (`digest`). A hand's shape changed, a
 * mass set or a grip taken after a body is made is state, not how the world was built.
 */
export class WorldMakeup {
  /** The engine's revision and the world's settings: the digest's first two lines. */
  private readonly base: readonly string[];
  private readonly bodies = new Map<RapierBody, string>();
  private readonly joints = new Map<object, { readonly parent: RapierBody; readonly child: RapierBody; readonly asked: string }>();
  private readonly grips = new Map<object, { readonly parent: RapierBody; readonly child: RapierBody }>();
  private readonly fixed = new Map<number, string>();
  /** The digest, until something is added or removed. */
  private named: number | null = null;

  constructor(revision: string, settings: unknown) {
    this.base = [revision, JSON.stringify(settings)];
  }

  addBody(body: RapierBody, asked: unknown): void {
    this.bodies.set(body, JSON.stringify(asked));
    this.named = null;
  }

  /** A joint, named by `key`, between `parent` and `child` with the frames `asked`. */
  addJoint(key: object, parent: RapierBody, child: RapierBody, asked: unknown): void {
    this.joints.set(key, { parent, child, asked: JSON.stringify(asked) });
    this.named = null;
  }

  /** A grip slot, named by `key`, between `parent` and `child`. */
  addGrip(key: object, parent: RapierBody, child: RapierBody): void {
    this.grips.set(key, { parent, child });
    this.named = null;
  }

  /** The fixed collider of `handle`. */
  addFixed(handle: number, asked: unknown): void {
    this.fixed.set(handle, JSON.stringify(asked));
    this.named = null;
  }

  removeGrip(key: object): void {
    this.grips.delete(key);
    this.named = null;
  }

  removeFixed(handle: number): void {
    this.fixed.delete(handle);
    this.named = null;
  }

  /** Removes `body` and every joint and grip slot it is an end of. */
  removeBody(body: RapierBody): void {
    this.bodies.delete(body);
    for (const [key, { parent, child }] of this.joints) {
      if (parent === body || child === body) this.joints.delete(key);
    }
    for (const [key, { parent, child }] of this.grips) {
      if (parent === body || child === body) this.grips.delete(key);
    }
    this.named = null;
  }

  /** The digest of all the world holds. A body is named by its place among the bodies. */
  digest(): number {
    if (this.named !== null) return this.named;
    const order = [...this.bodies.keys()];
    const at = (body: RapierBody): number => order.indexOf(body);
    const lines = [
      ...this.base,
      ...this.bodies.values(),
      ...[...this.joints.values()].map(({ parent, child, asked }) => `joint ${at(parent)} ${at(child)} ${asked}`),
      ...[...this.grips.values()].map(({ parent, child }) => `grip ${at(parent)} ${at(child)}`),
      ...this.fixed.values(),
    ];
    this.named = digest(lines.join("\n"));
    return this.named;
  }
}

/** A world as a save reads it: what it writes of the world, and what a load checks the save against. */
export interface SavedWorld {
  /** Rapier's world as it is now. */
  readonly raw: RAPIER.World;
  readonly bodies: ReadonlySet<RapierBody>;
  /** The grip slots, then the anatomical joints, each in the order made. */
  readonly grips: readonly Link[];
  readonly joints: readonly Link[];
  /** The bodies given a force or a moment for the next step, in the order asked. */
  readonly forced: ReadonlySet<RapierBody>;
  /** The world's digest (`WorldMakeup.digest`). */
  readonly digest: number;
  /** The solver's profile, which a save must share. */
  readonly coordinateAngularLimits: boolean;
  readonly pointContactFriction: boolean;
}

/**
 * The save of `world`: the header, each body's pose and pending-force reset, each link's handle
 * and release exclusion (grips then joints), then Rapier's snapshot. The solver holds a pose in
 * single precision, and a pose before its first step is as it was built.
 */
export function writeSave(world: SavedWorld): Uint8Array {
  const { raw, bodies, grips, joints } = world;
  const links = [...grips, ...joints];
  const forceOrder = new Map([...world.forced].map((body, i) => [body, i + 1]));
  const snapshot = raw.takeSnapshot();
  const poses = new Float64Array(HEADER + SAVED_BODY * bodies.size + 2 * links.length);
  poses[0] = SAVE_VERSION;
  poses[1] = bodies.size;
  poses[2] = grips.length;
  poses[3] = joints.length;
  poses[4] = world.digest;
  let k = HEADER;
  for (const body of bodies) {
    const p = body.pose.position;
    const q = body.pose.rotation;
    poses[k++] = p.x;
    poses[k++] = p.y;
    poses[k++] = p.z;
    poses[k++] = q.x;
    poses[k++] = q.y;
    poses[k++] = q.z;
    poses[k++] = q.w;
    poses[k++] = forceOrder.get(body) ?? 0;
  }
  for (const link of links) poses[k++] = link.handle ?? -1;
  for (const link of links) poses[k++] = link.suppressed ? 1 : 0;
  const bytes = new Uint8Array(poses.byteLength + snapshot.length);
  bytes.set(new Uint8Array(poses.buffer));
  bytes.set(snapshot, poses.byteLength);
  return bytes;
}

/** A save read and found to be of the world it is loaded into (`readSave`). */
export interface ReadSave {
  /** The save's Rapier world, restored: the loading world's from here on. */
  readonly next: RAPIER.World;
  /** Each link's impulse joint's handle, -1 for a link released: grips, then joints. */
  readonly handles: Float64Array;
  /** Each link's release exclusion, 1 or 0, in the same order. */
  readonly suppressed: Float64Array;
  /** The bodies whose force is reset on the next step, in the order they were asked. */
  readonly pending: readonly RapierBody[];
  /** Each body's saved numbers (`SAVED_BODY` apiece), in the bodies' order. */
  readonly poses: Float64Array;
}

/**
 * Reads the save `bytes` for `world`, or throws saying why it is not a save of that world. The
 * world is not touched: a save refused leaves it as it was.
 */
export function readSave(R: Rapier, bytes: Uint8Array, world: SavedWorld): ReadSave {
  const { raw, bodies, grips, joints } = world;
  const header = bytes.length >= DOUBLE * HEADER ? new Float64Array(bytes.slice(0, DOUBLE * HEADER).buffer) : [];
  const count = header[1] ?? NaN;
  const gripCount = header[2] ?? NaN;
  const jointCount = header[3] ?? NaN;
  if (header[0]! < 0 && header[0]! > SAVE_VERSION) throw new Error("that save is in an older format: make it again");
  if (header[0] === SAVE_VERSION && header[4] !== world.digest) {
    const otherwise = "that save has other bodies, joints or colliders, or a different physics configuration";
    throw new Error(`${otherwise}: it was made in a world built otherwise`);
  }
  const isCount = (n: number): boolean => Number.isInteger(n) && n >= 0;
  const links = [...grips, ...joints];
  const linkCount = gripCount + jointCount;
  const head = DOUBLE * (HEADER + SAVED_BODY * count + 2 * linkCount);
  const counted = header[0] === SAVE_VERSION && isCount(count) && isCount(gripCount) && isCount(jointCount);
  const next = counted && head < bytes.length ? R.World.restoreSnapshot(bytes.subarray(head)) : null;
  if (!next) throw new Error("these bytes are not a Rapier world");
  const poses = new Float64Array(bytes.slice(DOUBLE * HEADER, DOUBLE * (HEADER + SAVED_BODY * count)).buffer);
  const linkData = new Float64Array(bytes.slice(DOUBLE * (HEADER + SAVED_BODY * count), head).buffer);
  const handles = linkData.subarray(0, linkCount);
  const suppressed = linkData.subarray(linkCount);
  const restored = [...handles].filter((h) => h !== -1);
  // Every impulse joint the save holds is one of its links, of the type the link was made with, between its two bodies.
  let same = next.bodies.len() === raw.bodies.len() && next.colliders.len() === raw.colliders.len()
    && next.integrationParameters.coordinateAngularLimits === world.coordinateAngularLimits
    && next.integrationParameters.pointContactFriction === world.pointContactFriction
    && count === bodies.size && gripCount === grips.length && jointCount === joints.length
    && new Set(restored).size === restored.length && next.impulseJoints.len() === restored.length;
  const pending: RapierBody[] = [];
  let bodyIndex = 0;
  for (const body of bodies) {
    const order = poses[bodyIndex++ * SAVED_BODY + SAVED_BODY - 1]!;
    if (!Number.isInteger(order) || order < 0 || order > count || (order > 0 && pending[order - 1] !== undefined)) {
      same = false;
      break;
    }
    if (order > 0) pending[order - 1] = body;
  }
  for (let i = 0; same && i < pending.length; i++) same &&= pending[i] !== undefined;
  // Rapier's own set reads a handle whole; its JavaScript set reads the index alone, and takes a body made in a removed one's place for it.
  for (const body of bodies) same &&= next.bodies.raw.contains(body.rigid.handle);
  for (let i = 0; same && i < links.length; i++) {
    const handle = handles[i]!;
    const link = links[i]!;
    same &&= (suppressed[i] === 0 || suppressed[i] === 1) && (handle === -1 || suppressed[i] === 0);
    if (handle === -1) continue;
    same &&= next.impulseJoints.raw.contains(handle);
    if (same) {
      const joint = next.getImpulseJoint(handle);
      same &&= joint.type() === link.type
        && joint.body1().handle === link.parent.rigid.handle && joint.body2().handle === link.child.rigid.handle;
    }
  }
  if (!same) {
    next.free();
    throw new Error("that save has other bodies, joints or colliders, or a different physics configuration");
  }
  return { next, handles, suppressed, pending, poses };
}

/** Puts each of `bodies`' poses back as `read` saved them. */
export function restorePoses(read: ReadSave, bodies: ReadonlySet<RapierBody>): void {
  const { poses } = read;
  let k = 0;
  for (const body of bodies) {
    const { pose } = body;
    pose.position.set(poses[k]!, poses[k + 1]!, poses[k + 2]!);
    pose.rotation.set(poses[k + 3]!, poses[k + 4]!, poses[k + 5]!, poses[k + 6]!);
    k += SAVED_BODY;
  }
}

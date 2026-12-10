import type { ContactIdentity, ContactTarget } from "../../core/bodies/contact-identity.ts";
import type { BodyModel } from "../../core/bodies/models.ts";
import type { Pool } from "../../combat/pool.ts";
import type { World } from "../../core/world/world.ts";
import { enlist, type Combatant, type Enlistment } from "../combatant.ts";
import { endRulesOf, GAME_ENDS, type ConfiguredEndRule, type EndRuleConfig } from "./end-rule.ts";
import type { ArenaSeat as Side } from "./seat.ts";

/**
 * **A fight in the arena**: two sides of any number of bodies, and what decides it. A duel
 * (`Duel`) and a team bout (`TeamBout`) each have one.
 *
 * - **A member is out** by the first of the fight's end rules that puts it out, the game's
 *   unless the bout's recipe names its own (`GAME_ENDS`).
 * - **A member's life** (`Fight.life`) is its bar less what the end rules have drained: what the
 *   page's bar, the senses and the verdict read.
 * - **A side is beaten** when every member of it is out, and the other side wins; both beaten on
 *   one step is a draw.
 * - **At the cap** (`CAP_SECONDS`) the side with more life summed over its members wins, and
 *   equal sums draw.
 * - **At the verdict** every member's assist is withdrawn.
 * - **What a member touches** is named to its mind by the fight's labels: another member's
 *   segment, or the world.
 *
 * Its bout gives each member its id, its seed and where it stands, steps the world, and lays out
 * the state a save holds. The fight's own memory is the first slots of that state (`FightState`).
 */

/**
 * How long a fight runs before the lives decide it, s: at the cap the fuller life wins, which
 * decides only a recipe with end rules of its own, since the drain (`DRAIN_END`) has ended every
 * other by then.
 */
export const CAP_SECONDS = 120;

/**
 * How a fight ended: as the end rule that put the loser out names it (`EndRule.out`: `slain`,
 * `fallen`), or `time`, the lives at the cap (`endingText`).
 */
export type FightEnding = string;

/** How a fight was decided. */
export interface Verdict {
  /** Null is a draw. */
  readonly winner: Side | null;
  readonly ending: FightEnding;
  /** The fight's clock when it was decided, s. */
  readonly time: number;
}

/**
 * **What a fight remembers.** Its bout's state has these slots first (`Fight.stateWith`), so a
 * save of the bout holds them at its root.
 */
export interface FightState {
  /** The world's clock when the fight began, s. */
  readonly start: number;
  /** The world's step when the fight began. */
  readonly startStep: number;
  /** Null while the fight is on. */
  verdict: Verdict | null;
}

/** What a fight reads of its bout's recipe. */
export interface FightTerms {
  /** What puts a member out, in order: the game's (`GAME_ENDS`) unless given. */
  readonly ends?: readonly EndRuleConfig[];
  /** `CAP_SECONDS` unless given. */
  readonly capSeconds?: number;
  /** Seconds a body is down without a break before the fall's end rule puts it out (`DOWN_END`); null never does. */
  readonly recoverySeconds?: number | null;
}

/** A body of a fight: its combatant, its side and its model. */
export interface FightMember extends Combatant {
  readonly side: Side;
  readonly model: BodyModel;
}

/**
 * A body as its bout enlists it in a fight (`Fight.enlist`): an enlistment (`enlist`) with its
 * side and its model, less what the fight gives every member.
 */
export interface FightEnlistment extends Omit<Enlistment, "side" | "life" | "out" | "contactIdentity"> {
  readonly side: Side;
  readonly model: BodyModel;
}

export class Fight {
  readonly world: World;
  private readonly terms: FightTerms;
  private readonly cap: number;
  /** The end rules, in the recipe's order. */
  private readonly ends: readonly ConfiguredEndRule[];
  /** How long a member has been down without a break, s, as its bout counts it. */
  private readonly downFor: (member: FightMember) => number;
  /** Every member, in the order enlisted. */
  private readonly enlisted: FightMember[] = [];
  private readonly byId = new Map<string, FightMember>();
  /** What each member's segment is called by a mind that touches it, by the segment's physics body. */
  private readonly labels = new Map<number, ContactTarget>();
  /** What a body in contact with the physics body `other` touched: a member's segment by its label, or the world. */
  private readonly touched: ContactIdentity = (other) => other ? this.labels.get(other.id) ?? null : { kind: "world" };
  /**
   * Its memory. It is the fight's own record until its bout lays out its state (`stateWith`),
   * and that state from then on, so it is read through this field each time.
   */
  private state: FightState;

  /**
   * A fight in `world` under `terms`, with no member yet. `downFor` is how long a member has
   * been down without a break, s: a bout that keeps no such count answers zero.
   */
  constructor(world: World, terms: FightTerms, downFor: (member: FightMember) => number) {
    this.world = world;
    this.terms = terms;
    this.cap = terms.capSeconds ?? CAP_SECONDS;
    this.ends = endRulesOf(terms.ends ?? GAME_ENDS);
    this.downFor = downFor;
    this.state = { start: world.time, startStep: world.steps, verdict: null };
  }

  /** Every member, in the order enlisted. */
  get members(): readonly FightMember[] {
    return this.enlisted;
  }

  /** Null while the fight is on. */
  get verdict(): Verdict | null {
    return this.state.verdict;
  }

  /** Seconds since the fight began. */
  get clock(): number {
    return this.world.time - this.state.start;
  }

  /** Steps the fight has taken. */
  get steps(): number {
    return this.world.steps - this.state.startStep;
  }

  /**
   * The fight's clock as its senses show it (`createSenses`): when it started, and when it gives
   * the verdict at the latest, the cap or a drain's end before it. Both on the world's clock, s.
   */
  get span(): { readonly begins: number; readonly ends: number } {
    let longest = this.cap;
    for (const { rule, config } of this.ends) longest = Math.min(longest, rule.drainedBy?.(config) ?? Infinity);
    return { begins: this.state.start, ends: this.state.start + longest };
  }

  /**
   * The state of the fight's bout: the fight's slots (`FightState`), then `kept`, what the bout
   * remembers beside them. From here the fight reads its clock and writes its verdict there, so
   * a load of the bout's state is a load of the fight's.
   */
  stateWith<Kept extends object>(kept: Kept): FightState & Kept {
    const state = { start: this.state.start, startStep: this.state.startStep, verdict: this.state.verdict, ...kept };
    this.state = state;
    return state;
  }

  /**
   * Enlist a body in the fight (`enlist`). Its life is the fight's count of it, it is out once
   * the fight is decided or an end rule puts it out, and what it touches is named by the fight's
   * labels. Its bout disposes it.
   */
  enlist(joining: FightEnlistment): FightMember {
    const { model, ...enlisting } = joining;
    const { id, side, spec } = joining;
    const combatant = enlist(this.world, {
      ...enlisting,
      life: (pool) => this.lifeOf(pool),
      out: () => this.state.verdict !== null || this.eliminated(id),
      contactIdentity: this.touched,
    });
    for (const [segment, part] of combatant.built.segments) {
      const guard = spec.marks.guards.includes(segment);
      this.labels.set(part.body.id, Object.freeze({ kind: "body", body: id, segment, guard }));
    }
    const member: FightMember = { ...combatant, side, model };
    this.enlisted.push(member);
    this.byId.set(id, member);
    return member;
  }

  /** The member `id`; an error where the fight has none. */
  member(id: string): FightMember {
    const found = this.byId.get(id);
    if (!found) throw new Error(`no body ${id} in this fight`);
    return found;
  }

  /** The member `id`'s life, a fraction of its full life: its bar less what the end rules have drained, never below none. */
  life(id: string): number {
    return this.lifeOf(this.member(id).pool);
  }

  /** Whether the member `id` is out under the fight's end rules. */
  eliminated(id: string): boolean {
    return this.outBy(this.member(id)) !== null;
  }

  /**
   * Decide the fight, if the step just taken decides it; its bout calls this after each step.
   * At the verdict no member is given anything more: every assist is withdrawn.
   */
  judge(): void {
    if (this.state.verdict) return;
    this.state.verdict = this.decide();
    if (this.state.verdict) for (const member of this.enlisted) member.body.assist.withdraw();
  }

  /** The life of a member of `pool` (`life`): the drain stops at the verdict. */
  private lifeOf(pool: Pool): number {
    const seconds = this.state.verdict?.time ?? this.clock;
    let drained = 0;
    for (const { rule, config } of this.ends) drained += rule.drained?.(seconds, config) ?? 0;
    return Math.max(0, pool.bar() - drained);
  }

  /** How `member` is out: the ending of the first of the fight's end rules that puts it out, or null. */
  private outBy(member: FightMember): FightEnding | null {
    const { pool, body, built } = member;
    const one = { pool, life: this.lifeOf(pool), body, built, downFor: this.downFor(member) };
    for (const { rule, config } of this.ends) {
      const ending = rule.out(one, config, this.terms);
      if (ending !== null) return ending;
    }
    return null;
  }

  /** `side`'s life summed over its members. */
  private sideLife(side: Side): number {
    let sum = 0;
    for (const member of this.enlisted) if (member.side === side) sum += this.lifeOf(member.pool);
    return sum;
  }

  /** How `side` is beaten: the ending of its first member, once every member of it is out; null while one is in. */
  private beaten(side: Side): FightEnding | null {
    let first: FightEnding | null = null;
    for (const member of this.enlisted) {
      if (member.side !== side) continue;
      const ending = this.outBy(member);
      if (ending === null) return null;
      first ??= ending;
    }
    return first;
  }

  /** The verdict, if this step decides the fight: frozen, so one a page holds is a record no load writes into. */
  private decide(): Verdict | null {
    const left = this.beaten("left");
    const right = this.beaten("right");
    if (left !== null && right !== null) return Object.freeze({ winner: null, ending: left, time: this.clock });
    if (left !== null) return Object.freeze({ winner: "right", ending: left, time: this.clock });
    if (right !== null) return Object.freeze({ winner: "left", ending: right, time: this.clock });
    if (this.clock < this.cap) return null;
    const leftLife = this.sideLife("left");
    const rightLife = this.sideLife("right");
    const winner = leftLife > rightLife ? "left" : rightLife > leftLife ? "right" : null;
    return Object.freeze({ winner, ending: "time", time: this.clock });
  }
}

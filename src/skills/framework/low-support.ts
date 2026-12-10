import type { KeysOf, Part, PartConfig } from "../../parts/parts.ts";
import type { Body, BodyView } from "../../control/body.ts";
import type { LegsAsked, Skill } from "./skill.ts";

/** A support service's transition and the posture it asks of each channel's owner. */
export interface LowSupportReport {
  readonly stage: string;
  readonly ready: boolean;
  readonly posture: Readonly<Record<string, number>>;
}

/** A service that carries eligible legs goals through its supported transition. */
export interface LowSupportSkill extends Skill {
  select?(name: string | undefined, view: BodyView): void;
  readonly state: object;
  readonly report: LowSupportReport;
  /**
   * Whether the legs may walk as the service stands now. It is a reading and moves nothing. The
   * skills ask it twice a step: before the actions step, for what a route may ask of the legs,
   * and as the legs' goal is made, where a walk waits while it is false.
   */
  walks(): boolean;
  /**
   * One step of the service on the legs' goal, `dt` s long. A goal it does not carry comes back
   * as it is, and the service does not move. One it carries moves its transition toward the
   * goal's height (the legs' own height where the goal names none), and comes back as the
   * transition carries it.
   */
  carry(view: BodyView, goal: LegsAsked, dt: number): LegsAsked;
}

/** **A kind of low support**: a part of role `support` that makes the skill a body fights from low support by. */
export interface LowSupportPart<C extends PartConfig = PartConfig> extends Part<C> {
  readonly role: "support";
  readonly keys: KeysOf<C>;
  make(body: Body, config: C): LowSupportSkill;
}

declare module "../../parts/lookup.ts" {
  interface RoleParts {
    readonly support: LowSupportPart;
  }
}

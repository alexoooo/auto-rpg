import type { BalanceGoal } from "../../control/balance/goal.ts";
import type { Clearance } from "./navigation.ts";
import type { GaitLimits, GaitStop, LegsDrive, Locomotion, LocomotionPart } from "./locomotion-part.ts";
import { kitOf, menuOf, type MenuAsk, type SpotFinder } from "./menu.ts";
import { aimsState, keepingNothing, type Aims } from "./aim-part.ts";
import { facesTravel, SERVICES, type Intent, type Service } from "./intent.ts";
import type { Body, BodyCommand, BodyView } from "../../control/body.ts";
import { bodyEffectors } from "../../control/effectors.ts";
import type { EffectorGoal, FreedomPath, MusclePush, PointTask } from "../../control/motor.ts";
import type { SupportGoal } from "../../control/supported-motor.ts";
import type { ConfigurationName } from "../../core/bodies/spec/body.ts";
import type { Pose } from "../../core/bodies/spec/pose.ts";
import { LEG_RESOURCE, type ActionAround, type ActionClaim } from "./action.ts";
import { actionInstances, type ActionBinding, type ActionContact, type ExecutorBinding } from "./action-instances.ts";
import { actionResources } from "./action-resources.ts";
import type { GuardSkill } from "./guard.ts";
import type { WayRound } from "./arm-way.ts";
import type { Running, SkillsActions } from "./skills.ts";
import type { VariedConfig } from "./variations.ts";
import type { NavigationSight, Navigator } from "./navigation.ts";
import type { LegsAsked, LegsGoal, GaitName } from "./skill.ts";
import type { WalkEnvelope } from "../../control/balance/walk-envelope.ts";
import { directMovement } from "./movement.ts";
import { cos, hypot, sin } from "../../core/math/real.ts";
import { chainTo } from "../../control/kinematics.ts";
import { channelName } from "../../core/bodies/muscle/driver.ts";
import { attachment } from "../../core/bodies/read-body.ts";

/** The stops of legs that state none: no stretch, so the speed rule takes them nowhere. */
const NO_STOPS: readonly GaitStop[] = Object.freeze([]);

/**
 * What a skill set is made of, each made for its body: the executors and their actions, and the
 * services that run all the time around them (the legs, the guard, the navigation).
 */
interface MadeSkills {
  /** The body's aims (`configuredAims`): what they hold is the skills' state, and the menu asks them keeping nothing. */
  readonly aims?: Aims;
  readonly executors: readonly ExecutorBinding[];
  readonly actions: readonly ActionBinding[];
  readonly legs: Locomotion;
  /**
   * The gaits the legs go by, as their locomotion names them (`LocomotionPart.gaits`): what the
   * report names the one running by (`Running`); none, it names no gait.
   */
  readonly gaits?: ReturnType<NonNullable<LocomotionPart["gaits"]>>;
  readonly guard: GuardSkill;
  /** The arms that go to where they are posed round the body they are on (`wayRound`), whoever poses them; the rest go straight there. */
  readonly ways: readonly WayRound[];
  /**
   * What turns the mind's movement requests into walks and keeps a walk asked clear of what is
   * sensed (`navigatorOf`); none, a movement request is refused and a walk goes as asked.
   */
  readonly navigation: Navigator | null;
  /** The skill it navigates by, as the report names the one running (`Running`); none, it names none. */
  readonly planner?: VariedConfig | null;
  /** The supplied clearance policy; a navigator may supply its own. */
  readonly clearance: Clearance;
  /** Where the body stands to act on a window, for the menu's spots. */
  readonly spot: SpotFinder;
}

/**
 * One step's command while it is laid. Each default writes the controls no action writes, in the
 * order `command` calls them, and the actions' claims go over them last.
 */
interface CommandDraft {
  readonly posture: Record<string, number>;
  readonly pushes: MusclePush[];
  readonly points: PointTask[];
  readonly effectors: Record<string, EffectorGoal | null>;
  readonly paths: Record<string, FreedomPath>;
  readonly configurations: Partial<Record<string, ConfigurationName>>;
  /** The legs' answer where they stand on balance, or on a support; null where they give none. */
  balance: BalanceGoal | null;
  support: SupportGoal | null;
  /** The height legs that drive themselves hold the body low at on purpose (`BodyCommand.held`). */
  held: number | undefined;
  assist: BodyCommand["assist"];
}

/** The answer of legs that drive themselves (`LegsDrive`). */
type OwnDrive = Extract<LegsDrive, { readonly kind: "drive" }>;

/** One owner per concrete control, with defaults named and actions identified by instance id. */
export type Holders = Record<string, number | "default">;

/** Continuous command services attributed by the runtime that composes their writes. */
export type DefaultOwners = Record<string, DefaultOwner>;
type DefaultOwner = "motor" | "guard" | "locomotion";

/** A slot's default owner as its state holds it: its place here, 0 for none. */
const DEFAULTS: readonly (DefaultOwner | null)[] = Object.freeze([null, "motor", "guard", "locomotion"]);
const MOTOR = 1;
const GUARD = 2;
const LOCOMOTION = 3;
/** A slot's holder as its state holds it where no action does: none yet, or the defaults. */
const UNHELD = -1;
const DEFAULT = -2;

/** Admit, update and compose all commitments through the same anatomical ownership map. */
export function skillSet(body: Pick<Body, "built" | "muscles" | "view" | "envelope" | "afterPhysics">, services: MadeSkills) {
  const { executors, actions } = services;
  const { legs, guard } = services;
  const navigation = services.navigation;
  /** Each service by its name (`Service`), what a mind's chosen skill is selected in. */
  const chosen: Readonly<Record<Service, { select?(name: string | undefined, view: BodyView): void } | null>> = {
    guard,
  };
  const models = bodyEffectors(body.built).map(e => e.model);
  const feet = legs.supports.map(name => {
    const end = body.built.spec.ends?.find(end => end.name === name);
    if (!end) throw new Error(`unknown locomotion support ${name}`);
    const chain = chainTo(body.built, body.built.segments.get(end.segment)!);
    const from = "from" in end ? chain.findIndex(joint => joint.spec.name === end.from) : 0;
    const channels = chain.slice(Math.max(0, from)).flatMap(joint => joint.dofs.map((_dof, k) => channelName(joint, k)));
    return { name, segment: end.segment, channels };
  });
  const resources = actionResources(
    body.muscles.channels.map(c => c.name),
    models,
    feet,
    body.built.configurations.model.map(hand => hand.segment),
    [...body.built.segments.values()].map(segment => ({
      segment: segment.spec.name,
      channels: chainTo(body.built, segment).flatMap(joint => joint.dofs.map((_dof, k) => channelName(joint, k))),
    })),
  );
  // Each control by its slot (`ResourceMap.slots`); the legs' slots, each marked 1 in `legsHeld`.
  const slots = resources.slots;
  const count = slots.length;
  const legsSlots = resources.slotsOf([LEG_RESOURCE]);
  const legsHeld = new Uint8Array(count);
  for (let i = 0; i < legsSlots.length; i++) legsHeld[legsSlots[i]!] = 1;
  const on = attachment(body.built);
  const instances = actionInstances(executors, actions, resources, { attached: (effector) => on(body.built.segments.get(effector)!) });
  const guarding = guard.posture;
  // The channels a guard may write are fixed, so their slots are found once, as are the slots of
  // the guard's hands. Its posture is one object, which choosing another guard rewrites in place
  // (`guardRepertoire`): held once, read each step.
  const guardChannels = guard.channels ?? Object.keys(guarding);
  const guardSlots = guardChannels.map((channel) => resources.channel.get(channel) ?? -1);
  const guardEffectors = guard.effectors.map((hand) => resources.effector.get(hand) ?? -1);
  const guardPoses = guard.effectors.map((hand) => resources.pose.get(hand) ?? -1);
  const assisting = resources.ids.get("assist") ?? -1;
  const writes = writerOf(slots, models, resources.channel, legsHeld);
  const state = {
    actions: instances.state,
    aims: services.aims ? aimsState(services.aims) : [],
    legs: legs.state,
    navigation: navigation?.state ?? null,
    guard: guard.state ?? null,
    ways: services.ways.map((way) => way.state),
    command: { posture: guarding, pushes: [], balance: null } as BodyCommand,
    /** Each slot's holder: an action's id, the defaults (`DEFAULT`) or none yet (`UNHELD`). */
    owners: new Float64Array(count).fill(UNHELD),
    /** Each slot's default owner (`DEFAULTS`), where the defaults write it. */
    defaultOwners: new Uint8Array(count),
    /** Each slot's reserving action's id this step, `UNHELD` where none reserves it. */
    reservations: new Float64Array(count).fill(UNHELD),
    /** The hands a cover drove at the last step (`GuardReport.covering`). */
    covering: [] as string[],
    /** Whether last step an action held the legs with no balance (`ActionClaim.legs` null): the services resume when none does. */
    pushedLegs: false,
    /** Whether the last step's owner of the balance let a walk through: what a route may ask of the legs now. */
    walkable: true };
  const claims: { id: number; claim: ActionClaim; balance: boolean }[] = [];
  // Whether the defaults may write each slot this step: no action holds it, or the one that holds it leaves it unwritten.
  const open = new Uint8Array(count);
  const contacts: ActionContact[] = [];
  const around: ActionAround = { get heading() { return legs.heading; }, get placed() { return legs.placed ?? false; },
    walk: null, get face() { return legs.heading; }, get lower() { return legs.lower; } };
  const context = (intent: Intent): ActionAround =>
    ({ ...around, walk: intent.move, face: intent.face, lower: intent.lower ?? legs.lower });
  /** Whether the defaults write `slot` this step (`open`); a slot the body has not (-1) no action holds. */
  const available = (slot: number): boolean => slot < 0 || open[slot] === 1;
  /** `slot`'s default owner is `owner`, where the body has the slot. */
  const owned = (slot: number, owner: number): void => { if (slot >= 0) state.defaultOwners[slot] = owner; };
  /** The claim that holds the balance this step, if any. */
  const balanceClaim = () => {
    for (let i = 0; i < claims.length; i++) if (claims[i]!.balance) return claims[i];
    return undefined;
  };
  const stopObserving = body.afterPhysics((step, time) => {
    contacts.length = 0;
    for (const [effector, observation] of Object.entries(body.view.effectors)) for (const pair of observation.feedback?.pairs ?? []) {
      contacts.push({ effector, target: pair.target, loaded: pair.loaded, onset: pair.onset });
    }
    instances.observe(step, time, contacts);
  });
  // The skills always on as last read (`Running`): a new array where the gait, the navigation, the
  // guard or which is at work has changed since, so a report holds what it read.
  let running: readonly Running[] | null = null;
  const ran = {
    gait: null as NonNullable<MadeSkills["gaits"]>[number] | null,
    navigation: null as VariedConfig | null,
    guard: null as VariedConfig | null,
    walking: false,
    moving: false,
    covering: false,
  };
  const runningNow = (): readonly Running[] => {
    const gait = (legs.gait !== null && services.gaits?.find((one) => one.name === legs.gait)) || null;
    const planner = services.planner ?? null;
    const selected = guard.selected ?? null;
    const walking = (legs.pace ?? 0) > 0;
    const moving = navigation?.report.status === "moving";
    const covering = state.covering.length > 0;
    const unchanged = gait === ran.gait && planner === ran.navigation && selected === ran.guard
      && walking === ran.walking && moving === ran.moving && covering === ran.covering;
    if (running && unchanged) return running;
    ran.gait = gait;
    ran.navigation = planner;
    ran.guard = selected;
    ran.walking = walking;
    ran.moving = moving;
    ran.covering = covering;
    const of = (config: VariedConfig) => ({
      kind: config.kind,
      ...(config.variation === undefined ? {} : { variation: config.variation }),
    });
    running = [
      ...(gait ? [{ service: "legs" as const, ...of(gait.legs), label: gait.label, working: walking }] : []),
      ...(planner ? [{ service: "navigation" as const, ...of(planner), working: moving }] : []),
      ...(selected ? [{ service: "guard" as const, ...of(selected), working: covering }] : []),
    ];
    return running;
  };
  const report = {
    get running() { return runningNow(); },
    legs: {
      get heading() { return legs.heading; },
      get pace() { return legs.pace; },
      get reference() { return legs.reference; },
      get unmet() { return legs.unmet; },
    },
    guard: { get covering() { return state.covering; } },
    get navigation() { return navigation?.report; },
    get actions() { return instances.live; }, get ledger() { return instances.ledger; },
    /** The holders by slot name (`Holders`), made when read. */
    get holders(): Holders {
      const by: Holders = {};
      for (let i = 0; i < count; i++) {
        const holder = state.owners[i]!;
        if (holder !== UNHELD) by[slots[i]!] = holder === DEFAULT ? "default" : holder;
      }
      return by;
    },
    /** The default owners by slot name (`DefaultOwners`), made when read. */
    get defaultOwners(): DefaultOwners {
      const by: DefaultOwners = {};
      for (let i = 0; i < count; i++) {
        const owner = DEFAULTS[state.defaultOwners[i]!];
        if (owner) by[slots[i]!] = owner;
      }
      return by;
    },
  };
  /** The legs, the guard and the navigation begin again from `view`, in that order. */
  const resumeServices = (view: BodyView): void => {
    legs.resume(view);
    guard.resume(view);
    navigation?.resume();
  };
  const resume = (view: BodyView): void => {
    instances.resume(view);
    resumeServices(view);
  };
  // The gaits' limits as last read: a new array where a limit has changed since, so a report holds what it read.
  // An envelope's quantities carry the rule that computed them, a function, so a gait's is copied as
  // data (as `structuredClone` copies, its enumerable fields) once for each envelope the legs give.
  let limits: readonly GaitLimits[] = [];
  let envelopes: readonly (WalkEnvelope | null)[] = [];
  const gaitLimits = (): readonly GaitLimits[] => {
    const names = legs.gaits;
    const count = names ? names.length : 1;
    // A gait the legs have no limits for reads as none: no envelope, no stop. A gait's stops are data the legs keep, read as they are.
    const of = (i: number): GaitLimits | null => names ? legs.limitsOf(names[i]!) : legs;
    let same = limits.length === count;
    for (let i = 0; same && i < count; i++) {
      const was = limits[i]!;
      const one = of(i);
      same = envelopes[i] === (one?.envelope ?? null) && was.stops === (one?.stops ?? NO_STOPS)
        && was.slows === (one?.slows ?? NO_STOPS)
        && was.turnsOnto === (one?.turnsOnto ?? false);
    }
    if (!same) {
      const given = Array.from({ length: count }, (_, i) => of(i)?.envelope ?? null);
      limits = given.map((envelope, i) => {
        const one = of(i);
        return {
          envelope: envelope === envelopes[i] ? limits[i]!.envelope : envelope && structuredClone(envelope),
          stops: one?.stops ?? NO_STOPS,
          slows: one?.slows ?? NO_STOPS,
          turnsOnto: one?.turnsOnto ?? false,
        };
      });
      envelopes = given;
    }
    return limits;
  };
  /** Each service takes the skill the mind chose for it this step, where it chose one (`Intent.skills`). */
  const chooseServices = (view: BodyView, requested: Intent): void => {
    for (let i = 0; i < SERVICES.length; i++) chosen[SERVICES[i]!]?.select?.(requested.skills?.[SERVICES[i]!], view);
  };
  /**
   * The navigation's stage: `requested` with its movement made a walk (`navigated`). The legs
   * may walk where the last step's owner of the balance let a walk through.
   */
  const routed = (view: BodyView, requested: Intent, dt: number): Intent => {
    if (!navigation && requested.movement) throw new Error("a movement request to a skill set with no navigation");
    return navigated(navigation, { sight: { view, report }, legs, envelope: body.envelope, requested, dt, available: state.walkable });
  };
  /**
   * The actions' stage. The actions the mind interrupts stop, the rest step, and each live one's
   * claim is taken (`claims`). The controls an action holds are its own this step, and the
   * defaults may write those of them its claim leaves unwritten (`open`). It leaves whether a
   * route may ask the legs to walk next step (`state.walkable`).
   */
  const stepActions = (view: BodyView, intent: Intent, near: ActionAround, dt: number): void => {
    if (intent.interrupt?.length) instances.stop(view, intent.interrupt, "its mind took what it held");
    instances.step(view, intent.actions, near, dt);
    state.owners.fill(UNHELD);
    state.reservations.fill(UNHELD);
    open.fill(1);
    claims.length = 0;
    const live = instances.live;
    for (let i = 0; i < live.length; i++) {
      const item = live[i]!;
      const claim = instances.executor(item.id).command(view, item.id, near);
      resources.validate(item.holds, claim);
      const itemSlots = resources.slotsOf(item.holds);
      for (let k = 0; k < itemSlots.length; k++) {
        const slot = itemSlots[k]!;
        if (state.reservations[slot] !== UNHELD) throw new Error(`two instances own ${slots[slot]}`);
        state.owners[slot] = item.id;
        state.reservations[slot] = item.id;
        open[slot] = writes(claim, slot) ? 0 : 1;
      }
      claims.push({ id: item.id, claim, balance: itemSlots.includes(resources.balance) });
    }
    const legsAsked = balanceClaim()?.claim.legs;
    state.walkable = legsAsked ? legsAsked.walk === undefined && legsAsked.footing === undefined : available(resources.balance);
  };
  /** A command with nothing laid yet, but the assist an action asks: the last claim's that asks one. */
  const emptyDraft = (): CommandDraft => {
    let assist: BodyCommand["assist"];
    for (let i = 0; i < claims.length; i++) {
      const claim = claims[i]!.claim;
      if (claim.assist) assist = claim.assist;
    }
    return { posture: {}, pushes: [], points: [], effectors: {}, paths: {}, configurations: {},
      balance: null, support: null, held: undefined, assist };
  };
  /**
   * The guard's layer: its posture, then for each of its hands the cover it drives, the hand's
   * shape, and the hold it keeps on a hand that covers nothing. Each is laid on a control no
   * action writes.
   */
  const layGuard = (view: BodyView, intent: Intent, dt: number, draft: CommandDraft): void => {
    const { posture, effectors, configurations, points } = draft;
    for (let i = 0; i < guardChannels.length; i++) {
      const channel = guardChannels[i]!;
      const slot = guardSlots[i]!;
      if (guarding[channel] !== undefined && available(slot)) {
        posture[channel] = guarding[channel]!;
        owned(slot, GUARD);
      }
    }
    const covers = guard.command(view, intent.guard);
    state.covering.length = 0;
    for (let i = 0; i < guard.effectors.length; i++) {
      const hand = guard.effectors[i]!;
      const effector = guardEffectors[i]!;
      const posed = guardPoses[i]!;
      if (available(effector)) effectors[hand] = covers[hand] ?? null;
      if (effectors[hand]) {
        state.covering.push(hand);
        owned(effector, GUARD);
      }
      const pose = available(posed) ? guard.configuration?.(hand) ?? null : null;
      if (pose) {
        configurations[hand] = pose;
        owned(posed, GUARD);
      }
      const guardPoint = !effectors[hand] && available(effector) ? guard.hold?.(hand, dt) : null;
      if (guardPoint) {
        points.push(guardPoint);
        owned(effector, GUARD);
      }
    }
  };
  /**
   * The legs' layer. The legs are asked the goal of the action that holds the balance; an empty
   * goal where no action writes the balance; and nothing where an action holds the legs with no
   * balance. The intent completes the goal (`legsGoal`), and the legs answer with balance, a support or a drive of their
   * own (`layOwnDrive`). On the step an action lets go of legs it held with no balance, the
   * services begin again first.
   */
  const layLegs = (view: BodyView, intent: Intent, dt: number, draft: CommandDraft): void => {
    const legOwner = balanceClaim();
    const asked = legOwner?.claim.legs !== undefined ? legOwner.claim.legs : available(resources.balance) ? {} : null;
    const pushedLegs = legOwner?.claim.legs === null;
    if (state.pushedLegs && !pushedLegs) resumeServices(view);
    state.pushedLegs = pushedLegs;
    if (!asked) return;
    const drive = legs.goal(view, legsGoal(asked, intent, view, legs.heading), dt);
    if (drive.kind !== "drive" && drive.goal) {
      for (let i = 0; i < legsSlots.length; i++) if (available(legsSlots[i]!)) owned(legsSlots[i]!, LOCOMOTION);
    }
    switch (drive.kind) {
      case "balance":
        draft.balance = drive.goal;
        if (drive.posture) layPosture(drive.posture, draft);
        break;
      case "support":
        draft.support = drive.goal;
        break;
      case "drive":
        layOwnDrive(drive, draft);
        break;
      default: {
        const never: never = drive;
        throw new Error(`unknown locomotion command ${JSON.stringify(never)}`);
      }
    }
  };
  /**
   * The drive of legs that drive themselves: their assist, their hands' shapes and their posture,
   * each on a control no action writes; their pushes; and the height they hold the body low at.
   */
  const layOwnDrive = (drive: OwnDrive, draft: CommandDraft): void => {
    const { pushes, configurations } = draft;
    if (drive.assist && available(assisting)) {
      draft.assist = drive.assist;
      owned(assisting, LOCOMOTION);
    }
    for (const segment in drive.configurations) {
      const slot = resources.pose.get(segment) ?? -1;
      if (available(slot)) {
        configurations[segment] = drive.configurations[segment];
        owned(slot, LOCOMOTION);
      }
    }
    layPosture(drive.posture, draft);
    // The legs push their own channels, and any other no action holds: legs that hold the body whole.
    for (let i = 0; i < drive.pushes.length; i++) {
      const push: MusclePush = drive.pushes[i]!;
      const slot = resources.channel.get(push.channel) ?? -1;
      if ((slot >= 0 && legsHeld[slot] === 1) || available(slot)) {
        pushes.push(push);
        owned(slot, LOCOMOTION);
      }
    }
    draft.held = drive.held;
  };
  /** The legs' posture, each channel on a control no action writes. */
  const layPosture = (pose: Pose, draft: CommandDraft): void => {
    for (const channel in pose) {
      if (!Object.hasOwn(pose, channel)) continue;
      const slot = resources.channel.get(channel);
      if (slot === undefined) throw new Error(`unknown locomotion channel ${channel}`);
      if (available(slot)) {
        draft.posture[channel] = pose[channel]!;
        owned(slot, LOCOMOTION);
      }
    }
  };
  /** The actions' claims, each laid over the defaults in the order the actions are live. */
  const layClaims = (draft: CommandDraft): void => {
    for (let i = 0; i < claims.length; i++) {
      const claim = claims[i]!.claim;
      Object.assign(draft.posture, claim.posture);
      Object.assign(draft.paths, claim.paths);
      draft.pushes.push(...claim.pushes ?? []);
      draft.points.push(...claim.points ?? []);
      Object.assign(draft.effectors, claim.effectors);
      Object.assign(draft.configurations, claim.configurations);
    }
  };
  /**
   * Each arm that goes round the body led there (`WayRound`), where its posture alone carries its hand. What turns the hand for where
   * it is going waits until it is there.
   */
  const leadArms = (view: BodyView, draft: CommandDraft): void => {
    for (const way of services.ways) {
      const moved = draft.effectors[way.hand] || draft.points.some(({ segment }) => segment === way.hand)
        || way.channels.some((channel) => draft.paths[channel]) || draft.pushes.some(({ channel }) => way.carrying.includes(channel));
      if (moved) way.leave();
      else if (way.lead(view, draft.posture)) {
        draft.pushes.splice(0, Infinity, ...draft.pushes.filter(({ channel }) => !way.channels.includes(channel)));
      }
    }
  };
  /**
   * The step's command of what was laid. Balance that stands on a foot an effector goal also
   * drives is a defect: two controllers would own the foot.
   */
  const checkedCommand = (draft: CommandDraft): BodyCommand => {
    const { posture, pushes, points, effectors, configurations, balance, assist, support: supported, paths, held } = draft;
    const command: BodyCommand = { posture, pushes, points, effectors, configurations, balance: balance,
      ...(assist ? { assist } : {}), ...(supported ? { support: supported } : {}),
      ...(Object.keys(paths).length ? { paths } : {}), ...(held === undefined ? {} : { held }) };
    if (!command.balance) return command;
    for (let i = 0; i < command.balance.feet.length; i++) {
      const end = command.balance.feet[i]!;
      let k = 0;
      while (k < feet.length && feet[k]!.name !== end) k++;
      const segment = feet[k]?.segment;
      if (segment !== undefined && command.effectors?.[segment]) throw new Error(`two controllers own ${segment}`);
    }
    return command;
  };
  /** The step's holders are settled: a control no action writes is the defaults', and one an action writes has no default owner. */
  const settleOwners = (): void => {
    for (let i = 0; i < count; i++) {
      if (available(i)) state.owners[i] = DEFAULT;
      else state.defaultOwners[i] = 0;
    }
  };
  const kit = kitOf(executors, actions);
  /** What a mind's question of its actions is answered: as the next step would admit one, its aims keeping nothing they find. */
  const readiness: SkillsActions["readiness"] = (...asked) => keepingNothing(services.aims, () => instances.readiness(...asked));
  return {
    state, report, resume,
    legs: {
      get envelope() { return legs.envelope; },
      limitsOf: (gait: GaitName) => legs.limitsOf(gait),
      get gaits() { return gaitLimits(); },
      get leaves() { return legs.leaves; },
    },
    navigation: { clearance: services.clearance },
    actions: {
      kit,
      menu: (asked?: MenuAsk) => keepingNothing(
        services.aims,
        () => menuOf(kit, body.view, around, instances.readiness, services.spot, navigation?.report.request ?? null, asked),
      ),
      readiness, needs: instances.needs, around,
    },
    release(view: BodyView, reason: "takeover" | "idle" | "replaced" = "takeover") {
      instances.interrupt(view, reason);
      resumeServices(view);
      if (reason === "replaced") stopObserving();
      state.reservations.fill(UNHELD);
      state.owners.fill(DEFAULT);
      state.defaultOwners.fill(MOTOR);
      state.walkable = true;
      state.pushedLegs = false;
    },
    /**
     * One step of the skills: the body's command for `requested`. Its stages run in this order,
     * and each is one function above.
     */
    command(view: BodyView, requested: Intent, dt: number): BodyCommand {
      chooseServices(view, requested);
      const intent = routed(view, requested, dt);
      stepActions(view, intent, context(intent), dt);
      const draft = emptyDraft();
      state.defaultOwners.fill(MOTOR);
      layGuard(view, intent, dt, draft);
      layLegs(view, intent, dt, draft);
      layClaims(draft);
      leadArms(view, draft);
      const command = checkedCommand(draft);
      settleOwners();
      state.command = immutableCommand(command);
      instances.snapshot();
      return state.command;
    },
  };
}

/** What a slot controls, its kind, read from its name (`channel:<name>`, `balance`). */
const CHANNEL = 0;
const EFFECTOR = 1;
const POSE = 2;
const BALANCE = 3;
const ASSIST = 4;
const KINDS: Readonly<Record<string, number>> = Object.freeze({
  channel: CHANNEL,
  effector: EFFECTOR,
  pose: POSE,
  balance: BALANCE,
  assist: ASSIST,
});

/**
 * **Whether a claim writes a slot**, read from each slot's kind and name, found once: `slots` the
 * controls by id, each effector's chain's channels (`models`, by `channel`'s slots), and the legs'
 * slots (`legs`, 1 for each of theirs). A claim writes a channel's posture or push; an effector's
 * goal or point, or any channel of its chain, which a goal of the defaults' would take from it; a
 * hand's pose; a legs goal writes every control of the legs (the balance and its feet's chains),
 * which the legs complete.
 */
function writerOf(
  slots: readonly string[],
  models: readonly { readonly segment: string; readonly channels: readonly string[] }[],
  channel: ReadonlyMap<string, number>,
  legs: Uint8Array,
): (claim: ActionClaim, slot: number) => boolean {
  const kinds = new Uint8Array(slots.length);
  const names: string[] = [];
  const chains: (readonly number[])[] = [];
  for (let id = 0; id < slots.length; id++) {
    const slot = slots[id]!;
    const colon = slot.indexOf(":");
    const kind = KINDS[colon < 0 ? slot : slot.slice(0, colon)];
    const name = slot.slice(colon + 1);
    if (kind === undefined) throw new Error(`no control ${slot}`);
    kinds[id] = kind;
    names.push(name);
    const model = kind === EFFECTOR ? models.find((one) => one.segment === name) : undefined;
    chains.push(model ? model.channels.map((one) => channel.get(one)!) : []);
  }
  const writes = (claim: ActionClaim, slot: number): boolean => {
    if (claim.legs !== undefined && legs[slot] === 1) return true;
    const name = names[slot]!;
    switch (kinds[slot]) {
      case CHANNEL: {
        if (claim.posture?.[name] !== undefined || claim.paths?.[name] !== undefined) return true;
        const pushes = claim.pushes;
        if (pushes) for (let i = 0; i < pushes.length; i++) if (pushes[i]!.channel === name) return true;
        return false;
      }
      case EFFECTOR: {
        if (claim.effectors?.[name] !== undefined) return true;
        const points = claim.points;
        if (points) for (let i = 0; i < points.length; i++) if (points[i]!.segment === name) return true;
        const chain = chains[slot]!;
        for (let i = 0; i < chain.length; i++) if (writes(claim, chain[i]!)) return true;
        return false;
      }
      case POSE: return claim.configurations?.[name] !== undefined;
      case BALANCE: return claim.legs !== undefined;
      default: return claim.assist !== undefined;
    }
  };
  return writes;
}

/**
 * **The legs goal the legs are given** (`LegsAsked`): `asked`, its walk, facing and gait the
 * intent's where it leaves them out, and its height the intent's lowering under standing where it sets
 * none. A footing asked stands, facing the legs' `heading`. Standing where a walk arrived (`Intent.rest`), on both
 * feet with no centre, pose or swing asked, the centre of mass is held over the place it arrived at. Standing, it halts where the
 * intent does (`Intent.halt`).
 */
function legsGoal(
  asked: LegsGoal,
  intent: Pick<Intent, "move" | "face" | "facing" | "lower" | "destination" | "gait" | "rest" | "halt">,
  view: Pick<BodyView, "standing">,
  heading: number,
): LegsAsked {
  const height = asked.height ?? (intent.lower === undefined || view.standing === null ? undefined : view.standing - intent.lower);
  const gait = asked.gait ?? intent.gait;
  const named = gait === undefined ? {} : { gait };
  if (asked.footing) return { ...asked, walk: null, face: heading, height, ...named };
  const walk = asked.walk !== undefined ? asked.walk : intent.move;
  const rests = walk === null && intent.rest !== undefined
    && asked.centre === undefined && asked.feet === undefined && asked.pose === undefined && asked.swing === undefined;
  const facing = asked.facing ?? intent.facing;
  return {
    ...asked,
    walk,
    face: asked.face ?? intent.face,
    ...(facing === undefined ? {} : { facing }),
    height,
    destination: asked.destination ?? intent.destination,
    ...named,
    ...(walk === null && intent.halt ? { halt: true } : {}),
    ...(rests ? { centre: intent.rest } : {}),
  };
}

/**
 * **`requested` with its movement made a walk**: the walk `navigation` takes toward the movement
 * asked, or the walk asked as a movement along its way, at the speed rule's speed under the goal's
 * ceiling (its own pace, or the walk's speed; asked to walk, no faster than the plain walk forward
 * of `envelope`), facing as asked or along the route where it asks to; a walk asked with no
 * movement kept clear of the solids sensed. Nothing walks where the legs are not `available`, and
 * with no navigation the walk goes as asked.
 */
function navigated(navigation: Navigator | null, { sight, legs, envelope, requested, dt, available }: {
  readonly sight: NavigationSight;
  readonly legs: Pick<Locomotion, "heading" | "envelope" | "stops" | "slows" | "turnsOnto">;
  readonly envelope: WalkEnvelope | null;
  readonly requested: Intent;
  readonly dt: number;
  readonly available: boolean;
}): Intent {
  const { view } = sight;
  const h = legs.heading;
  const velocity = requested.move;
  const request = requested.movement
    ?? (velocity ? directMovement(velocity[0] * sin(h) + velocity[1] * cos(h), velocity[0] * cos(h) - velocity[1] * sin(h)) : null);
  const ceiling = Math.min(requested.pace ?? (velocity && !requested.movement ? hypot(velocity[0], velocity[1]) : Infinity),
    requested.walk && envelope ? envelope.ways.forward.value : Infinity);
  const result = navigation?.step({ sight, request, gait: legs, ceiling, dt, available }) ?? null;
  if (requested.movement && result) {
    return {
      ...requested,
      move: result.move,
      face: facesTravel(requested.travelFacing, result.destination) ? result.face ?? requested.face : requested.face,
      ...(result.destination === undefined ? {} : { destination: result.destination }),
      ...(result.rest === undefined ? {} : { rest: result.rest }),
    };
  }
  if (navigation && view.senses.solids?.length && velocity) return { ...requested, move: navigation.steer(view, h, velocity) };
  return requested;
}

/**
 * The step's command frozen through: its readers share it without freezing an executor's own motion
 * state. Its numbers are finite, but a push's speed, which may be unbounded (`MusclePush`).
 */
function immutableCommand(command: BodyCommand): Readonly<BodyCommand> {
  // What a value copied is: the command's, its pushes (each a push), or a push's speed, which may be unbounded.
  const copy = <T>(value: T, kind: "command" | "pushes" | "speed"): T => {
    if (typeof value === "number" && (kind === "speed" ? Number.isNaN(value) : !Number.isFinite(value))) {
      throw new Error("an action command needs finite numbers");
    }
    if (Array.isArray(value)) return Object.freeze(value.map(item => copy(item, kind === "pushes" ? "pushes" : "command"))) as T;
    if (value !== null && typeof value === "object") {
      const result: Record<string, unknown> = {};
      for (const key in value) {
        if (Object.hasOwn(value, key)) {
          result[key] = copy(value[key], key === "pushes" ? "pushes" : kind === "pushes" && key === "speed" ? "speed" : "command");
        }
      }
      return Object.freeze(result) as T;
    }
    return value;
  };
  return copy(command, "command");
}

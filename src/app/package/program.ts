import { carriedName, type Loadout } from "../../core/bodies/items/carried.ts";
import { modelLabel, type BodyModel } from "../../core/bodies/models.ts";
import type { BodySpec, SkillChoices } from "../../core/bodies/spec/body.ts";
import { remembered } from "../../core/remembered.ts";
import type { MindConfig } from "../../minds/catalog/config.ts";
import { catalogOf, FIGHT_ENTRY } from "../../minds/catalog/catalog.ts";
import type { MirrorChannel, MirrorStatics } from "../../minds/mirror.ts";
import type { Met, PackageBody, PackageFighter, PackageProgram, PackageSays, PackageStart } from "../../minds/package/format.ts";
import { seatHost } from "../../minds/seat/apart.ts";
import { ENTRANTS } from "../entrants.ts";
import { toolkitLists } from "../toolkit.ts";
import { decodeExact } from "../apart/codec.ts";

/**
 * **What an AI's file made of today's AI holds** (`scripts/pack-ai.mjs`): this module and all it reads, bundled as one script with its
 * trained data written in, and the fighter it is made of. It answers the format's calls (`PackageProgram`) with the seat a Mind
 * apart is made in (`seatHost`), so it is the game's own code that plays, as it was when the file was made.
 */

/** The fighter an AI is made of. */
export interface PackedFighter {
  readonly model: BodyModel;
  readonly loadout: Loadout;
  readonly mind: MindConfig;
  /** Its character's skills, in their character's order: the order the Mind weighs them in. */
  readonly skills: SkillChoices;
  /** The body it was made for. */
  readonly body: PackageBody;
}

/** The game's catalog as it is when the file is made, without the kind of Mind that is a file. */
const AI = catalogOf(() => ({ ...toolkitLists(), entrants: ENTRANTS }));

/** Whether anything `made` says is said otherwise in `given`: a key `made` has not is no difference. */
function differs(made: unknown, given: unknown): boolean {
  if (made === null || typeof made !== "object") return !Object.is(made, given);
  if (given === null || typeof given !== "object") return true;
  if (Array.isArray(made) && made.length !== (given as readonly unknown[]).length) return true;
  return Object.entries(made).some(([key, one]) => differs(one, (given as Record<string, unknown>)[key]));
}

const massOf = (body: PackageBody): number => body.segments.reduce((sum, { mass }) => sum + mass.value, 0);

/** What `loadout` puts in the hands, as a person says it. */
export function handsOf({ left, right }: Loadout): string {
  const held = [right, left].filter((one) => one !== "empty").map((one) => `the ${carriedName(one).toLowerCase()}`);
  return held.length === 0 ? "empty hands" : held.join(" and ");
}

/** What sets `body` apart from the one `fighter` was made for, the first difference that counts, as a note; null where nothing does. */
function noteOf({ model, loadout, body: made }: PackedFighter, body: PackageBody): string | null {
  const name = modelLabel(model);
  if (made.model !== body.model) return `Made for the ${name}`;
  if (differs(made.held ?? [], body.held ?? [])) return `Made for ${handsOf(loadout)}`;
  const mass = massOf(made);
  const given = massOf(body);
  if (mass !== given) return `Made for a ${mass < given ? "lighter" : "heavier"} ${name}`;
  return differs(made, body) ? `Made for a ${name} built another way` : null;
}

/** One fighter's AI, seated alone. */
function fighterOf(mind: MindConfig, specOf: (body: PackageBody) => BodySpec, given: PackageStart): PackageFighter {
  const { statics, seed, phase, rules, dt, at } = given;
  const host = seatHost({ ai: AI });
  const channel: MirrorChannel = { inbound: given.inbound, outbound: given.outbound, told: [], heard: 0 };
  const hear = (met: readonly Met[]): void => {
    for (const one of met) channel.told.push(one);
  };
  const told: MirrorStatics = { ...statics, spec: specOf(given.body) };
  hear(given.met);
  host.handle(0, { kind: "make", recipe: { catalog: "ai", config: mind, name: "ai", seed, phase, rules, statics: told, dt }, at }, channel);
  return {
    act(now, inbound, met) {
      hear(met);
      channel.inbound = inbound;
      host.handle(0, { kind: "step", at: now }, channel);
    },
    think: (orders) => host.decide(0, orders),
    idle: (now) => host.handle(0, { kind: "idle", at: now }, channel),
    end: () => host.handle(0, { kind: "dispose" }, channel),
    says(): PackageSays {
      const { holder, report } = host.says(0);
      if (!report) return { holder };
      const { phase: doing, focus, heading, gaits, navigation } = report;
      return { holder, doing, focus, heading, gaits, navigation };
    },
  };
}

/** **The AI of `fighter`**, written as `encodeExact` writes it, once the data its Mind reads has loaded. */
export async function program(fighter: string): Promise<PackageProgram> {
  const packed = decodeExact(fighter) as PackedFighter;
  const { mind, skills } = packed;
  await AI.loadData(AI.treeData(mind));
  /** A body with this AI's own skills, the same object each time. */
  const specOf = remembered((body: PackageBody): BodySpec => Object.freeze({ ...body, skills }));
  return {
    check(body) {
      const spec = specOf(body);
      const refused = AI.stageRefusal(spec, mind, FIGHT_ENTRY);
      if (refused !== null) return { refused };
      return { posture: AI.controllerOf(mind).builtIn(spec, mind, AI.partLookup), note: noteOf(packed, body) };
    },
    start: (given) => fighterOf(mind, specOf, given),
  };
}

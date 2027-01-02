import type { Hook } from "../../core/bodies/step-host.ts";
import type { Command } from "../../minds/command/commands.ts";
import { FOLLOW_LEADER } from "../../minds/command/follow-leader.ts";
import { INDEPENDENT } from "../../minds/command/independent.ts";
import type { TeamLevel, TeamSenses } from "../../minds/command/senses.ts";
import { createTeam, type MemberReport } from "../../minds/command/team.ts";
import { hypot } from "../../core/math/real.ts";
import { cryptModel } from "../dungeon/actors.ts";
import type { Duel } from "./duel.ts";
import { sensedAs } from "./scripted.ts";
import { type ArenaSeat as Side, otherSeat as otherSide } from "./seat.ts";

/**
 * The arena's ground as a team of one knows it: every body within range in sight, no door, nothing
 * to explore, no exit, and every route the straight way. A lone member asks where no other stands,
 * and its Mind's own navigator routes it round the stage's solids.
 */
const OPEN_GROUND: TeamLevel = Object.freeze<TeamLevel>({
  objective: "battle",
  sees: (from, to, metres) => hypot(to.x - from.x, to.z - from.z) <= metres,
  look: () => {}, fits: () => true, passes: () => true, route: (_, to) => [to], frontier: () => null,
  doorway: () => null, open: () => true, exit: () => null,
});

/** **A side of a bout a person leads** (`ledSide`). */
export interface LedSide {
  /** The person's live input (`TeamSenses.lead`), which the page sets as the keys and the pointer change; null for nobody. */
  lead: TeamSenses["lead"];
  /** The person's command, heard at once. */
  hear(command: Command): void;
  /** What its team says of the side. */
  report(): MemberReport;
  dispose(): void;
}

/**
 * `side` of `duel` as a team of one, which goes for its opponent where its person lets it go by itself: stepped in the sensing phase, after
 * the senses and before every Mind, until the verdict, its orders given to the side (`Duel.order`),
 * so the bout's tape holds them and plays it again with no person.
 */
export function ledSide(duel: Duel, side: Side): LedSide {
  const team = createTeam(OPEN_GROUND, {
    auto: INDEPENDENT.create(OPEN_GROUND, INDEPENDENT.defaults), kept: FOLLOW_LEADER.create(OPEN_GROUND, FOLLOW_LEADER.defaults),
  });
  const { model } = duel.duelists[side];
  const { radius } = cryptModel(model);
  const senses = (): TeamSenses => {
    const { report } = duel.duelists[side].minded;
    const { id, at, fighting, life } = sensedAs(duel, side);
    return {
      time: duel.clock, look: true, lead: led.lead,
      members: [{
        id, at, fighting, held: false, vitality: life, radius, post: null,
        navigation: report?.navigation ?? null, gaits: report?.gaits ?? null, heading: report?.heading ?? null,
      }],
      others: [sensedAs(duel, otherSide(side))],
    };
  };
  const leading: Hook = duel.world.sense(() => {
    if (!duel.verdict) duel.order(side, team.step(senses()).orders.get(side)!);
  });
  const led: LedSide = {
    lead: null,
    hear(command) { team.hear(command, senses()); },
    report: () => team.report(side),
    dispose() { leading.dispose(); },
  };
  return led;
}

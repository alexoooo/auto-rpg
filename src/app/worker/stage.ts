import { physicalReading } from "../../control/observation.ts";
import { attachment } from "../../core/bodies/read-body.ts";
import type { EngineName } from "../../core/physics/engines.ts";
import type { GameContext } from "../../game/context.ts";
import { SIDES } from "../../game/arena/duel.ts";
import type { Verdict } from "../../game/arena/fight.ts";
import type { TeamRecipe } from "../../game/arena/team-bout.ts";
import { aftermathLeft } from "../../game/aftermath.ts";

import { createBout } from "../../evaluation/bout.ts";
import type { MindPlace } from "../../minds/seat/apart.ts";
import type { DuelNews } from "./duel-stage.ts";
import type { CryptNews } from "./crypt-stage.ts";
import type { TapeEntry } from "./protocol.ts";
import { frameLayout, packFrame, type FramedBody, type RosterBody } from "./frame.ts";
import type { ArenaSeat as Side } from "../../game/arena/seat.ts";
import { scopedAsync } from "../../core/construction.ts";
import { damageCues, type DamageCue } from "./damage-cues.ts";

/** What a stage tells the page beside its frames. */
export interface StageNews {
  /** Contact wounds since the last news, on the frame clock. */
  readonly hits?: readonly DamageCue[];
  /** The bout's verdict, once given. */
  readonly verdict?: Verdict;
  /** The stage holds here: the world runs no more until the page runs it again. */
  readonly held?: boolean;
  /** A duel's, every step (`duelStage`). */
  readonly duel?: DuelNews;
  /** A Crypt run's, every step (`cryptStage`). */
  readonly crypt?: CryptNews;
}

/**
 * **A world a worker steps**: built from a screen's recipe exactly as Node builds it, stepped one
 * step at a time, and read out as frames (`frame.ts`).
 */
export interface Stage<Card = unknown, Input = never> {
  readonly hz: number;
  /** Its bodies, in the frame's order. */
  readonly roster: readonly RosterBody<Card>[];
  step(): void;
  /** The world as it stands, written into `into` where given (a frame's length, `frameLayout`), else into a new array. */
  frame(into?: Float64Array): Float64Array;
  /** What has happened since the last call that the page is told of; null when nothing has. */
  news(): StageNews | null;
  /** Whether it has played what it is for: no step is taken past it. */
  over(): boolean;
  /** Take what the page tells it as it runs (`DuelInput`, `CryptInput`), before the next step; a stage that takes none refuses. */
  input(input: Input): void;
  /** Every order or input given so far, as the stage keeps it: with what built it, the whole of what made it. */
  tape(): readonly TapeEntry[];
  dispose(): void;
}

/** Runtime adapters supplied by composition; a mind pool initializes before its world is built. */
export interface StageRuntime {
  readonly minds?: () => MindPlace | undefined | Promise<MindPlace | undefined>;
}

/** A body of a team bout as the page draws it: its side, and its fighter's place in that side's line. */
export interface TeamCard {
  readonly side: Side;
  readonly index: number;
}

/** **A team bout as a page starts it** (`teamStage`): its recipe, played to the end of its aftermath (`aftermathLeft`), on `engine`. */
export interface TeamStart {
  readonly recipe: TeamRecipe;
  readonly engine?: EngineName;
}

/**
 * **A team bout's stage**: `start`'s bout built by `buildTeamBout`, its minds' data loaded first,
 * played to the end of its aftermath, using the runtime's minds adapter.
 */
export async function teamStage(
  context: GameContext,
  { recipe, engine }: TeamStart,
  { minds: makeMinds }: StageRuntime,
): Promise<Stage<TeamCard>> {
  const { treeData, loadData } = context.catalog;
  const { buildTeamBout } = createBout(context);
  await loadData(SIDES.flatMap((side) => recipe[side].flatMap(({ mind }) => treeData(mind))));
  return scopedAsync(async (scope) => {
    const minds = scope.own(await makeMinds?.());
    const built = scope.own(await buildTeamBout(recipe, { ...engine === undefined ? {} : { engine }, ...minds ? { minds } : {} }));
    const { world, bout } = built;
    const dispose = scope.dispose;
    const hits = damageCues(() => bout.blows, (id) => bout.members.find((member) => member.id === id)!.built);
    const roster = bout.members.map((member) => ({
      id: member.id,
      segments: [...member.built.segments.keys()],
      card: { side: member.side, index: bout.members.filter(({ side }) => side === member.side).indexOf(member) },
    }));
    const { length } = frameLayout(roster);
    const bodies: FramedBody[] = bout.members.map((member) => {
      const read = physicalReading(member.built);
      const on = attachment(member.built);
      return {
        segments: member.built.segments,
        attached: (name) => on(member.built.segments.get(name)!),
        life: () => bout.life(member.id),
        out: () => bout.eliminated(member.id),
        down: () => read().down,
        centre: () => read().centre,
      };
    });
    let told = false;
    return {
      hz: world.hz, roster,
      step: () => world.step(),
      frame: (into) => packFrame(bodies, into ?? new Float64Array(length), world.time, world.steps),
      news() {
        const wounds = hits();
        if (told || !bout.verdict) return wounds.length ? { hits: wounds } : null;
        told = true;
        return { verdict: bout.verdict, hits: wounds };
      },
      over: () => aftermathLeft(bout.verdict?.time ?? null, bout.clock) <= 0,
      input() { throw new Error("a team bout takes no input"); },
      tape: () => [],
      dispose,
    };
  });
}

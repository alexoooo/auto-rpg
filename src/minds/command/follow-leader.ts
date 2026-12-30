import { commanderEntry, type Commander, type Objective } from "./commander.ts";
import { foeUpon, lyingSince, UPON, worthFighting } from "./goals.ts";
import type { TeamLevel } from "./senses.ts";

/**
 * **Following the leader**: each member fights the nearest foe upon it (`foeUpon`), and keeps to it;
 * with none it keeps its post, or with no post goes after the leader. The leader, with nobody to
 * follow, is told nothing: its person steers it.
 */
function followLeader(level: TeamLevel): Commander {
  const state = { targets: {} as Record<string, string | null>, down: {} as Record<string, number> };
  return {
    state, sight: UPON,
    command(view) {
      lyingSince(state.down, view, level);
      const foes = view.others.filter((foe) => worthFighting(foe, state.down, view.time));
      const objectives = new Map<string, Objective>();
      for (const { id, at, post } of view.members) {
        if (view.look) state.targets[id] = foeUpon(level, at, state.targets[id] ?? null, foes);
        const foe = state.targets[id] ?? null;
        if (foe !== null && view.living.has(foe)) objectives.set(id, { kind: "fight", foes: [foe], task: "fighting" });
        else if (post) objectives.set(id, { kind: "hold", at: post.at, face: post.face, task: "holding" });
        else if (view.leader !== null && id !== view.leader) objectives.set(id, { kind: "follow", member: view.leader, task: "with you" });
      }
      return objectives;
    },
  };
}

/** A person's party: they lead its first member, and the others keep with it. */
export const FOLLOW_LEADER = commanderEntry<{ readonly kind: "follow-leader" }>({
  label: "Led by you", sides: ["party"], defaults: { kind: "follow-leader" }, keys: { kind: true }, faults: () => [],
  create: followLeader,
});

# Leave individual combat to the Mind

**Proposed 2026-12-20.** The owner asked, "i don't want the Commander to make any fine-grained
combat decisions like approaching/facing" and "so you'd have a Commander and a sub-interface
of ExplicitCommander or something like that?"

**Where it stands.** The [Level-clearer](../../src/minds/command/clearer.ts) stopped choosing
strike positions, aim and timing in `2a1efd3d5`. It still orders an approach and a facing.
The [Mob](../../src/minds/command/mob.ts) also assigns places around a foe based on reach.
The Commander remains read-only under the owner's instruction. This plan describes a future
interface change. Mind development proceeds through the hub with the Commander frozen.

## Two contracts

Share the lifecycle, state and reporting in [team.ts](../../src/minds/command/team.ts).
Parameterize the decision by the view it reads and the result it gives each member. Keep
the two contracts separate so an autonomous policy cannot acquire explicit control through
the shared interface.

| Contract | What it reads | What it issues | Users |
| --- | --- | --- | --- |
| `Commander` | Team positions, visible foes, member availability, health and level objectives | One objective per member | Level-clearer, Mob, Independent and automatic party decisions |
| `ExplicitCommander` | The detailed view and any player or script input | [Orders](../../src/minds/orders.ts) | Player controls, Drill, Stand, Sway and Beats |

Give automatic policies a narrow view throughout, including their helpers. Omit attack reach,
heading, gait limits, kit, strike menu, action phases and predicted outcomes. Keep detailed
reports available to the Mind, explicit controls and inspection tools.

An autonomous objective names the goal and just the information it needs.

| Objective | Payload | Example |
| --- | --- | --- |
| `engage` | Foe ID | Defeat the assigned skeleton |
| `travel` | Destination | Leave through the open gate |
| `hold` | Post | Guard the doorway |
| `follow` | Member ID | Stay with the leader |

The Commander can distribute targets, regroup or withdraw the party. During an engagement
the Mind chooses whether to close, circle, turn, strike, defend or back away. It chooses
among the fighter's skills. The navigator finds a route to the destination the Mind chooses.
Travel and hold destinations must serve a level or team goal. Updating them around a moving
foe to steer a fighter would recreate combat positioning.

## Implementation order

1. **Establish what the Mind can do today.** Use the hub to compare unaided combat with
   the existing target-only order `{ foe: id, face: null }`. Omit `move` because `move: null`
   requests a stop. Check distant, obstructed and fallen targets. Record which walks and
   strikes were available, which the Mind chose and what prevented contact. Develop missing
   capabilities in the relevant hub Mind or skill task. Keep the Commander unchanged.
2. **When the owner lifts the freeze for this change, split the contracts.** Carry the
   distinction through the [registry](../../src/app/registration/commanders.ts), party plan
   and Arena and Dungeon hosts. Deliver `engage` as the target-only order. No delivery code
   may infer a range, facing, waypoint, attack or timing from the foe. Preserve the delivered
   orders used for replay.
3. **Migrate both sides.** Remove reach-based approaches, combat facing, routes to attack
   positions and the Mob's ring assignments from autonomous decisions. Keep exploration,
   target assignment, pursuit of last known locations and exit selection. Check that the Mind
   can route around cover and past fallen bodies while pursuing a visible target.
4. **Keep player control per member.** The [party](../../src/minds/command/party.ts) gives
   explicit instructions priority for the selected members. A plain attack names a foe.
   Forward a particular skill, limb or aim only when requested. When an order completes or is
   cancelled, clear it and request a fresh objective immediately. Hold lasts until cancelled.
   Other members continue their assignments.

## Verification

- Check that automatic policies cannot read a strike menu or issue movement, facing, skill,
  aim, limb or firm orders alongside `engage`. Check the delivered order too. TypeScript
  alone cannot tell why a policy chose a travel destination.
- Check player override, handback, explicit drills and replay in both hosts. Follow the
  [project checks](../../AGENTS.md#checks-and-landing) for each change.
- Add a Rootbound evaluation to the hub. Use the stock solo empty-handed Warrior against
  three empty-handed skeletons with 2 HP each. Include seeds `858824858`, `13` and `177013`
  for diagnosis and reserve unseen seeds before tuning. Report clears, failures, time to
  last kill, time to exit and every gap over 10 seconds without enemy damage, including
  the opening. End the damage check at the last kill. Verify the door opens then and the
  Warrior walks through unaided.
- Compare Arena fights across opponents and starting distances. Report combat results
  separately from the interface checks. Keep the boundary intact if performance falls.
  Move the settled contracts into [the architecture](../architecture.md#command) when this
  work lands and retire this plan.

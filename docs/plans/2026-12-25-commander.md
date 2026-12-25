# One Commander interface, and the Option Commander

**Planned 2026-12-25.** The owner: "unlike the Mind which is an interface with different implementations, it looks like the Commander
is something structural and the Explicit Commander is not an interface that extends Commander. and also the Commander
implementation looks like an ad-hoc hack. please don't perpetuate this broken design." On what goes in it: "whatever we do there must be
general and simple, without any hard-coded hacks"; "there's not any Mind decision related code in the Commander"; "the commander is only
for high level commands, not for granular fighting decisions"; "nothing can be hard-coded for this level or the Dungeon". On what it does
today: "why do we need to lose anything, when we have total control of the entire codebase?" And: "yes, build it this way, starting
with the split."

## Done when

- `Commander` is one small interface with equal implementations, and its types cannot name a skill, a limb, a stance or a facing.
- A person's controls and the drills' scripts are no Commanders. Either can give a body orders with no Commander there.
- A fighter given several foes picks among them by its own Mind.
- An Option Commander can be picked in the game beside today's Level-clearer. It draws back, spares the hurt, passes a stalled fight or a
  foe who stays down, and keeps together, because its forecast says so and not by a rule for each. The owner says whether the old one goes.

## What is wrong today

- The game only runs `ExplicitCommander`s. A `Commander` is an inner part that `deliver` wraps into one, and neither extends the other.
  Three wrappers (`explicitEntry`, `commanderEntry`, `partyEntry`) register them.
- Three jobs share the name: leading a team (Level-clearer, Mob, Independent), a person's keys and mouse (`party.ts`, which holds the
  Level-clearer inside itself so that a person can interrupt it), and a script for one body in a drill (Drill, Stand, Sway, Beats).
- The scripts need the kit, the menu and the actions under way, so every Commander's host has to provide them.
- The Level-clearer has five modes, a dozen numbers set by hand and a branch for battles in most of its decisions.

## The design

A Mind takes `Orders` and does not know who wrote them. There are three writers, and none contains another:

```
Commander   -> Objective -> Orders --+
PlayerOrders             -> Orders --+-> Mind
OrderScript              -> Orders --+
```

```ts
interface Commander {
  readonly state: object;                                      // plain data, saved whole
  readonly sight: number;                                      // how far its members see a foe, m
  command(team: TeamView): ReadonlyMap<string, Objective>;     // by member id; one not named stands
}

type Objective = { readonly task: string } & (                 // the word or two the screen shows
  | { readonly kind: "fight"; readonly foes: readonly string[] }
  | { readonly kind: "go"; readonly to: GroundPoint }
  | { readonly kind: "hold"; readonly at: GroundPoint }
  | { readonly kind: "follow"; readonly member: string });
```

| Piece | Where | What it is |
| --- | --- | --- |
| `Commander`, `Objective`, `TeamView` | `src/minds/command/commander.ts` | the interface above. `idle`, `report`, `notice`, `hear` and `looked` leave it |
| the Commanders | `src/minds/command/` | `clearer`, `mob`, `independent` and `follow-leader` (today's "Led by you" once the person's orders are out of it: fight a foe upon you, else hold where you were left, else follow the leader). One registry, one way to register, no wrapper |
| `PlayerOrders` | `src/minds/command/player-orders.ts` | what a person has told each member until it is done or cancelled: selection, go, drawn routes and their slots, attack, face, hold, keys. A plain class with no registry and no config; `picks` goes |
| `Team` | `src/minds/command/team.ts` | joins them. It narrows the view, has the team look, asks the Commander for the members who are free, and is the only place an objective becomes orders. It says what each member is doing, for the screen and for a waiting enemy |
| `OrderScript` | the type in `src/game/arena/`, the four scripts in `src/evaluation/scripts/`, registered in `src/app/registration/scripts.ts` | one body's orders from what it and its Mind report, with a status a drill reads. `DuelRecipe.commanders` becomes `scripts` |
| doors | `src/minds/command/doors.ts` | `throughDoors`, for the person's walks and the Commander's alike |

**The one rule of `Team`**: a member obeys the person's order if it has one, and otherwise its Commander's objective. An order that is done, or
that its navigator says cannot be carried out, gives way as soon as the Commander has an objective for that member; with no Commander,
or none for that member, it stands. So a person can take over any member at any time under any Commander, and an Arena side
a person leads is a `Team` with no Commander.

A Crypt side with no Commander (`enemies: null`) stands. The hub's cover diagnosis uses that in place of the Stand script.

## Step 1: the split

No change in behaviour, but for the differences listed. Three commits on main, each passing the checks:

1. **Cases first.** The fingerprint plays no Level-clearer and no person's orders. Add three crypt cases, before any code moves: the
   Level-clearer alone in a battle; the Level-clearer leading two through an escape level; a party of two given a fixed list of a person's
   commands (go, attack, hold, face, regroup, stop, select). Read them on that commit: it is the "before".
2. **The scripts out**: `OrderScript`, its registry, `DuelRecipe.scripts`, the four moved, the drills and their readers following. Bouts saved
   under the old recipe key are caches and are played again.
3. **`Commander`, `PlayerOrders` and `Team`**: the Crypt and the Arena make a `Team`; `ExplicitCommander`, `deliver`, the three wrappers and
   `teamOfOne` go. The architecture's Command section is rewritten.

**What will differ**, because two versions of one rule become one:

- Under "Led by you", a companion (never the leader) called back comes back before it takes on a foe on its way; one whose walk cannot be
  finished goes back to its post or its leader and does not keep trying; one turned by a person keeps that facing until it has turned,
  not for good.
- On an escape level under the Level-clearer, an attack or a hold a person gave no longer lets go of a foe because it has lain 30 s.
- An enemy may be found waiting one step later than now. If the fingerprint shows it, the cases moved are named.
- A body nobody leads counts as waiting, so it is fixed at its post while the party is far off. The Stand script's never was. Only the hub's
  cover diagnosis has one.

**Checks**: `npm run check`, `npm test`, `npm run build`; the fingerprint, every case it moves named and explained by the list above or else
mended; a browser look at the Crypt under both party Commanders (select, go, drawn route, attack, hold, regroup, turn), and at the Arena with
a side led by hand and the mind editor open. In `layer-contracts.test.mjs` the reason above each test stays and only its set-up follows.

`leaving()`, which picks the fallen body a walk to the exit goes round, moves into `Team` as it is and is no part of any Commander. It comes
out when the crypt runs of `817be93ba` show the navigator does without it.

## Step 2: the Mind chooses among its foes

`Orders.foe` becomes `foes`, "fight these and no other". The Option Mind already weighs its foe against the nearest others and takes the best
choice; naming one foe is what stops it. How it prices, its Options and its rule for changing foe do not change, and nowhere is there a rule
that a standing foe comes first. It also reports the foe it is on (`MindReport.focus`), which the screens show.

- `share` gives out the foes in sight by turns until each is given, so a lone fighter has them all. The Mob and the Level-clearer
  take a setting for how many foes each member is given at most: 1, as now, until the reading below. Then the better one stays and the
  setting goes.
- A first version is written and unchecked: `.tmp/commander/step2-foes.patch`, on the old interfaces. The orders, the Mind's side and `share`
  carry over; the Commanders' side is written again on step 1.
- **Read** through the hub's Rootbound task, start by start on the 144 starts (seeds 1201 to 1344) main has been played on: wins, the longest
  gap without damage, how often he attacks a fallen foe while another stands near, how often he changes foe, and compute a decision. Starts
  `reserved` and `fresh` stay unseen for the Crypt plan. If he chooses badly, the fault is in what the Mind expects of each foe and is mended
  there, never by a rule in a Commander.
- With one foe named nothing may move: the fingerprint holds that.

## Step 3: the Option Commander

It works as the Option Mind does: list the plans, forecast each, take the best. `option` is its kind, beside `clearer`, and no default moves.

- **The input exists.** Every Option Mind reports for each foe it has weighed the share of that foe's life it expects to deal a second and of
  its own to lose (`Prospect`). No Commander reads it. `MemberView` gains it; the kit, the menu and the actions stay out.
- **Plans**: all fight, each its share; all go on to the level's next place; all go back the way they came; and fight with the most hurt one,
  two, ... of them going back. That is a few more plans than there are members, not every combination.
- **Forecast**: plain arithmetic, no physics. Each side loses life at the expected rates and whoever reaches zero drops out. A foe that
  stands and is near goes on dealing its damage to those who walk past or away; one that is down deals none. The answer is who is left,
  with how much life, after how long.
- **Choice**: the most life left in the team, less a price on time. A plan that leads nowhere is worth nothing, so where the level's way out is
  shut until every foe is dead the team fights, with no question of what kind of level it is.
- **The level** answers where to go next with one method, `next`: the way out once it is open and known, else the edge of what has been explored,
  else nowhere. `objective` goes from `TeamLevel`. `Team` keeps where each foe was last seen, once, for every Commander.
- **Correction**: the life the foes have really lost, against what was expected, scales the expectation. That is what ends a stalled fight.
- **A foe nobody has weighed** is taken as the average of those weighed. With none weighed the team fights, and its Minds then weigh them.
- **With no foe in sight** the team walks no faster than its slowest member, as a person's group order does (`pace`).
- **Set by hand**: the price of a second, how fast what is seen overrides what was expected, and sight.

Order inside the step:

1. **Read the estimates first**: over the 144 starts, what each `Prospect` said against the life lost in the seconds after it, for standing and
   fallen foes apart. This says how strong the correction must be. Estimates that do not even rank the foes rightly are mended in the Mind first.
2. Build it. One test holds each of the five behaviours in a made-up team view, with no rule in the code that names it.
3. Play it beside the Level-clearer on battle and escape levels, alone and in a party, and give the owner both to pick from.

## Where it stands

Step 1 is built: the cases (`8b01c1c9c`), the scripts (`d6b7c648e`, which moved none of the fingerprint's readings) and the split itself
(`618ab1636`), looked at in a browser: the Crypt under both party Commanders and an Arena side led by hand obey every order and are handed
back. The split moved none of the fingerprint's 81 cases either. Step 2 is built with the setting at one foe, `foes` in the
Mob's and the Level-clearer's configs (`e4928092c`), and moved no pose in the fingerprint's 81 cases; its reading is left. Both its sides wait for main to settle how a strike
is priced (`074c05956`, the Crypt plan's), as choosing among foes is made of those prices, and are then played on one commit of main. No price
reads the life a foe has left, so a nearly dead one is worth no more to strike than a fresh one: the first cause to look at if all the
foes read worse than one. The Rootbound task takes a `party`, the Commander's config,
once its hub is started again. Step 3 is not begun.

A second session works on the [Crypt plan](2026-12-24-crypt.md) in worktrees and lands on main; neither edits the other's files.

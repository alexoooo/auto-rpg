# The Robbed Crypt: a small level that somebody lives in

**Planned 2026-12-30.** The owner: "i want smaller levels than Diablo 1, maybe something closer to Nuclear Throne in size. but i don't want it to be one big
open area, i do want some separation, but the whole thing needs to feel cohesive"; "you have bandits that hang out around camp fires, so it kinda feels like the
world is 'lived in'"; "i don't want to do inventory management, it should be more like UFO where you just get all the items at the end of a level". Of the dead lying
down and then getting up: "i like that!"

A fourth level beside the other three, which stay as they are. It is one ruined building cut into areas, not rooms joined by corridors. Robbers have broken in and
camp around a fire, and among the tombs the dead lie until somebody comes too near.

## Why the Random Crypt falls flat

Medians of 40 Random Crypts and 20 Generated Depths, seeds from 1, read on 2026-12-30.

| | Random Crypt | Generated Depths | Rootbound Crypt |
| --- | --- | --- | --- |
| Floor | 889 m² | 876 m² | 132 m² |
| Floor a foe | 127 m² | 55 m² | 44 m² |
| Walk past every foe | 140 m | 153 m | 13 m |

- **One room fills the screen and the next is out of sight**, behind a shut door and 11 m of bare corridor. The screen holds about 18 by 21 m of ground
  (`zoom` 5.2 at 30 degrees), and a room is about 14 by 15.
- **There is no way round.** It is always four rooms, two by two, with one of the four links missing.
- **Nobody is doing anything.** Foes stand at drawn spots, all facing +z, and see him at 14 m whichever way they face.

## What it is to be

| | |
| --- | --- |
| Floor | 250 to 400 m², in 5 to 7 areas of 25 to 90 m² |
| Walls between areas | one cell thick, and no corridors |
| Openings | mostly open arches 3 m wide, and rows of columns that sight passes |
| Ways | at least one loop, so the camp can be reached from two sides |
| Landmark | the camp's fire, seen from at least two other areas |
| Foes | 4 to begin with: three at the fire and one on watch. In the end dozens, in groups of 1 to 4, with 5 bodies or fewer fighting at once |

The ground stays flat: every walk is a body's own, and none has been taught a stair or a ledge.

## What is there already, so is not built

- **A level whose way out opens once every foe is dead** (`DungeonBattle`, `src/game/dungeon/map.ts`). In an escape level the Level-clearer gives up at more than
  one foe a member (`POLICY.odds`, `clearer.ts`), so this level is a battle.
- **An open arch**: a `Door` with `open: true` from the start gets no box and no leaf, the kit still sets its `portal`, and saves, fog and sight all take it.
- **Things that stop feet and not eyes**: `DungeonObstacle.blocksSight`. A `rack`, `tomb`, `bench` or `cluster` does so today; a `column` stops both.
- **The dressing of any floor plan** (`dressCryptMap`, `crypt-plan.ts`), and a fire's `basket`. No new art is needed, and Blender is not on this machine.
- **The best fighter for a bandit is the Warrior's body with empty hands**, the one fighter of `hub/focus.json`. The skeletons are the Crypt's own foes, taken as
  they are: nothing is trained or tuned for them.

## Dozens of foes

The owner: "i want to have dozens of enemies in a level -- but there would be 5 or fewer units actually fighting at a given time", at 120 steps a second. How the machine keeps up is
[a plan of its own](2026-12-30-many-foes.md). What it asks of the level:

- a foe is held still, with no mind and no muscles, until he has noticed something (step 6 here, step 4 there);
- a group is at most 4, and no place on the floor is within the notice of more than 4;
- at most one group walks about.

**He goes alone, and he may well die.** The owner: "no companions, it's fine if he dies -- we'll work on the balance later". So no step here waits on how often he wins, and no
number of foes or of HP is turned to change it.

## Rules for every step

- Each step is committed on main alone, with the game working after it.
- Every map is a function of its seed, made with the core's arithmetic. The layout, the dressing and the foes draw from streams of their own.
- What a seed cannot make well it refuses, and that seed's next draw is tried, at most 40. Every seed gives a map or says why not.
- A number here is a first guess, set by eye once it can be watched.
- The gate for each: `npm run check`, `npm test`, `npm run build`, a look in a browser at `?play=dungeon&scene=robbed-crypt`, and the fingerprint.
  No case of an older level may move unless the step names it.

## Step 1: three ways to lay it out

New folder `src/game/dungeon/robbed/`. One type, three makers:

```ts
/** A way from one area to another. Every kind can be walked. */
export interface Way {
  readonly between: readonly [number, number];
  readonly kind: "arch" | "columns";
  readonly at: Point;
  readonly axis: "x" | "z";
}
/** A building with nobody in it: its floor, its areas, the ways between them, and its two ends. */
export interface Shell {
  readonly size: number;
  readonly floor: Uint8Array;
  readonly rooms: readonly Room[];
  readonly ways: readonly Way[];
  /** The area the camp goes in. */
  readonly camp: number;
  readonly start: Point;
  /** The way out: a gate in an outer wall, and the place beyond it. */
  readonly gate: { readonly at: Point; readonly axis: "x" | "z" };
  readonly exit: Point;
}
/** One style of layout: a shell from a stream of draws. `sound` says whether it will do. */
export type Layout = (pick: Pick) => Shell;
export const LAYOUTS = { cut, dug, blocks } satisfies Record<string, Layout>;
```

| File | What it does |
| --- | --- |
| `cut.ts` | One square of 19 to 21 cells a side, cut in two again and again by walls one cell thick, until each area is 25 to 90 m². Areas that share 5 cells of wall or more can be joined. It joins them all by a tree, then adds the way that makes the longest loop. |
| `dug.ts` | Six or seven boxes side by side. In each a digger walks at random, clearing 2 by 2 cells, until 60% of its box is floor. Boxes are then joined as above. Uneven walls, and still separate areas. |
| `blocks.ts` | A 3 by 3 grid of blocks written by hand as rows of text, 7 by 7 cells, each open in the middle of the sides it can be joined on. At least eight blocks, turned and mirrored by the seed. Two corners of the grid stay rock. |

`shell.ts` holds the types and `sound(shell): Refused | null`, the one judge of all three:

1. floor of 250 to 400 m²;
2. every area, and the exit, reached from the start by a body with `LEVEL.clearance` about it, the gate at least 18 m of walking away with floor beyond it;
3. at least one loop: some way can be shut and every area is still reached;
4. the camp's area is neither the first nor the one at the gate, has 4 by 4 cells clear, and its middle is in sight of the floor of two other areas.

`robbed-crypt.ts` exports `generateRobbedCrypt(seed, layout)`, which in this step returns the `Shell`.

**The sheet.** A script in `.tmp/robbed-crypt/` writes one HTML page: 20 seeds of each layout, drawn small, with floor, areas, loops, walk to the gate, the cells
that see the camp, and how often a seed was drawn again. It is opened for the owner and goes when the plan lands. Nothing waits on it: all three can be played after
step 3.

**Done when** seeds 0 to 199 of each layout give a map, at most 5 in 100 refused outright, and the fingerprint has a case (`crypts, robbed` since step 3) that hashes
seeds 0 to 99 of all three.

## Step 2: he explores a level of several areas to its end

As the code stands a battle of several areas can go on for ever. Two faults, both in what the team is told of the ground:

- **He walks to and fro before floor nobody can see.** `explorationGoal` (`map.ts`) goes to the nearest seen cell beside an unseen one. The cells of the shut way out
  and the cell under a column are floor and never seen, so the cells beside them stay the nearest for good. A neighbour that cannot be seen no longer counts.
  The Random Crypt has the second fault today, in its chapel.
- **With everything seen and a foe out of sight he stands still.** `frontier` is null, and he forgets a foe after 10 s (`POLICY.forget`). In a battle with a foe
  alive, `frontier` then gives the area the team has not seen for the longest. The run keeps, for each area, when one of its cells was last in sight.

This is of the ground and not of the Commander, whose code does not change.

**Done when** a level of three areas with a shut gate, a column in an opening and a foe who has gone home out of sight is cleared, as a fingerprint case
`crypt, the Level-clearer in several areas`. The cases of the Level-clearer in an older level may move; each that does is named in the commit.

## Step 3: it can be played

**The level.** `generateRobbedCrypt` now returns a `CryptRoomPlan`, as `generateCryptDungeon` does. Door 0 is shut, at the gate. The other ways are open doors, and a
row of columns is a wide opening with `column` obstacles 3 m apart.

**Who waits where** is on the map, for this level alone:

```ts
/** One who waits at a spawn: his character, and the place he faces. */
export interface Post {
  readonly character: string;
  readonly toward: Point;
}
```

`DungeonMap.posts` is absent in the older levels, whose saves hold the map and so must keep its shape. Where it is there it says who each spawn is, and
`DungeonBattle.enemy` is null. A body is built facing `toward` (`Enlistment.heading`).

**The camp** is a new kind of room, `camp`, in `CryptRoomKind`: a fire in a basket at the middle, solid, .8 m across and no bar to sight; two benches about it;
two racks. Each `switch` over the kinds has a `never` default, so the type check lists what must learn of it. Three foes stand 1.6 m from the fire, facing it, and one
in another area faces the way in. None sees the start.

**The other areas** are `guard`, `burial`, `chapel` and `rootbound`, each at most twice. Today's arrangements measure from a room's centre and need a room 11 m a side,
so nothing of them would fit. Here a piece stands with its back to a wall (`robbed/furnish.ts`), clear of the ways by `LEVEL.clearance`: a burial area has one tomb
to every 20 m² or so, a guard area racks and benches, a chapel its altar.

**The bandit** is a character in `assets/characters/characters.json`: `bandit`, on `man`, label "Bandit", the Warrior's skills, `items` "empty,empty",
`attributes: { "hp": 2 }`, and two words new to a character (`CHARACTER_WORDS` and the shape check beside it, `models.ts`):

- `wears`, over its body's: boots and no armour, so that he is not taken for the hero. The page hands it to a dressed body as `clothing`, which `dress.ts` takes
  already, and `wearing` (`src/game/audio/body-sounds.ts`) reads it, so that he does not clank.
- `foe: true`: he is not offered as a hero (`HERO_CHARACTERS`, `run-players.ts`). The Arena offers him as it does any character.

What names a foe by its body's model would call him "Warrior", so it goes by character: `actorName` (`run.ts`, `run-view.ts`), the worker's `CryptCard`, the HUD's column
(`main.ts`), and the menu's enemy slots, `rosterOn`, `read` and `write` (`run-players.ts`). A skeleton's and a reptile's character has its model's name, so old addresses read
the same.

**The menu.** "The Robbed Crypt" joins the levels. Which battle, map, foes and opening zoom a level has is asked today in several places by comparing names (`setup.ts`,
`main.ts`). They become one table by scenario. "Dungeon options" gains "Layout" (Halls, Burrows, Blocks), shown for this level alone and carried in the address as
`layout`. The default is Halls (`cut`).

**The look.** What thin walls and small areas break:

| What | Change |
| --- | --- |
| A wall 2.8 m high hides the 4.8 m of floor behind it. `cutawayShader` (`reference-look.ts`) cuts the four sides of every room, which does for Halls and Blocks, but skips rock inside a room's bounds, as in Burrows | A wall piece with floor within 5 cells behind it is cut wherever it stands |
| A wall cell has one face (`wallFaces`), and the area on its other side sees a plain back | None: the kit's walls are whole all round, and the back reads as a wall |
| A torch, niche or banner on a wall that is cut would hang in the air | They go only where the wall hides no floor (`hidesFloor`). A banner today does not even ask whether there is a wall |
| An area with no such wall has no light | A basket on the floor lights it, as in the camp |
| A fire is in a niche or on a bracket, told by looking for a niche at its cell, and its shadows fall one way | A `TorchPlacement` says its kind: `niche`, `bracket` or `floor`. One on the floor stands at floor height and throws its light all round |

A rule here follows a wall's recorded face and adds no draw, so the older crypts are drawn as they were, but for one thing: the near walls of a notched corner, which stood
whole before their floor, are now cut with the walls beside them. Two cases move, then: `cut-away, ...` for that, and `crypts, ...` for the new word in a
`TorchPlacement`.

**Look for**, in all three layouts, seeds 1 to 5: is the next area in sight from each; does a wall cut low look different from a thing he can see over; does the
fire draw the eye; do the frame meter's steps/s keep up with real time. In a level this small every foe is within `WAKE_METRES` of the start, so all run at once.
With 4 foes that is 5 bodies, as many as are ever to fight. No more are added until foes who have noticed nothing are held (step 6).

**Done when** a Warrior with empty hands under the Level-clearer plays seeds 1 to 5 of each layout to an end, won or lost, with nobody stuck, and the fingerprint
has a case `crypt fight, robbed` of 24 s.

## Step 4: no run gets stuck

How often he wins is not asked. That every run comes to an end is.

- The hub plays it: `POST /tasks/robbed { by, seeds, layout, hp? }`, in a new file `hub/robbed.mjs`, which stays: later steps ask it again. A start says how it ended, how
  long it took, which areas he saw, and the longest time with no damage dealt and no new floor seen. `hp` is the hero's own, so that he can be given enough to
  live to the far end. The Rootbound starts the hub keeps go by the code they load, so step 2 and step 3 have them played afresh when next asked. None is played for this plan.
- 8 starts of each layout, one Warrior with life to spare, at most 8 lanes.
- 60 s with nobody hurt and no new floor seen is a fault of the level or of how it is explored, and is mended here.

**Done when** all 24 end in the way out, with none stuck.

## Step 5: what happened here

Each event is a function on a finished building, before anyone is placed. A seed draws one or two beside the first. `sound` judges the building again afterwards.

| Event | What it leaves |
| --- | --- |
| Break-in (always) | The start is a hole in an outer wall, with rubble inside it, and dirt and scatter from there to the camp |
| Collapse | One arch is closed by rubble, and another wall is broken through |
| Roots | They spread from one outer wall over the areas nearest it, by distance and not by room |
| Barricade | Racks and benches across an arch. It is seen through and not walked through |
| Robbed tombs | Near the camp, tombs stand askew with scatter about them. Far from it they are whole |

What is lit follows from this too: the burial area farthest from the camp has no fire of its own.

**Done when** the sheet, made again, shows each event in at least 10 of 60 maps. A fresh session that has not read this plan is shown pictures of five seeds
and asked what happened there. It names the break-in in at least four.

**Read**: of 60 maps the break-in shows in all, a barricade in 27, robbed tombs in 21 and a collapse in 15; roots are drawn in 21. Two sessions, shown the first
moment of five seeds and told not to guess, named the break-in in none: the hole was first full of stone, and then had paving outside it. With the ground outside bare,
and a second picture of each seed as the first foe comes in sight, a third named it in all five, and the robbers' camp, the filled arches and the barricade too.

## Step 6: foes who do not see everything

**A post gains** `group: string`, whose members tell each other what they notice, and `does`: `stand`, or `walk` with the places it goes between. The run gives a member's
post to its team in place of `MemberSense.home`. In an older level it makes each foe a post from its spawn, a group to each and nothing to face, and does not write it on
the map. One who walks is not "waiting" and is never fixed near the party.

**A new Commander, "Watch"** (`src/minds/command/watch.ts`), for the enemies, beside the Mob and not in its place. It is `pursuit` (`mob.ts`) with another answer to who
sees a foe:

- ahead, within 60 degrees of the way its legs face (`MemberSense.heading`, which `MemberView` gains): 8 m, so that he sees them, at 12 m, before they notice him. Where the
  heading is null, its post's. One that is fighting or searching sees so far all round;
- any other way: 3 m, near enough to be heard;
- one that notices calls out, and its group knows .8 s later. A shout reaches another group only along a clear line within
  8 m, and only where the two together are 4 or fewer;
- one that has lost sight goes to where it last saw him, and after `ALERT_SECONDS` returns to its post.

A fixed member is led like any other (`team.ts`): once its objective is no longer to wait, the run lets it go. The objective `hold` gains `face`, which `ordersFor` hands on
as `Orders.face`. The level names its enemies' Commander, as it does the party's, and the menu can still give it the Mob. The four numbers are its config.

**At the fire** three stand facing it. **On watch** one faces the way in. **On his rounds** one goes between two areas.

**One who has noticed nothing is held** (step 4 of [the other plan](2026-12-30-many-foes.md)), so the level can now have many. The number of foes goes to 12 and then to 24, in groups of 1 to 4
over more of the areas. At each, the 24 starts of step 4 are played again, to find a run that sticks.

**Look for**: can he walk round behind the camp and get a first blow in; does a camp that wakes come as a camp; does a foe who has not noticed him still raise his
guard or step away. His Mind senses every body whatever his team knows. If it shows, his senses leave out whom his team has not noticed.

**Done when** a run with the Mob plays the same to the bit as before this step, `--relay 127` holds with the Watch, and at 24 foes no start of step 4 sticks.

## Step 7: the dead get up

In the burial areas skeletons lie by the tombs. They are bones on the floor, to him and to the player, until somebody comes too near. Then they get up, by the ways up
they have. No two seeds have them in the same place, and most tombs have none.

**One new thing: a living body that lies limp until it is stirred.** `does: "lie"` joins the posts, with `known: false` for the dead.

- **It is laid down as it is built**, on its back, by a root rotation that `enlist` does not take yet, a hand above the floor. It settles in the first second.
- **Its level is `limp`**, and `fixed` with nobody near (`levelsOf`). Letting go of a body and taking it up again is done today for every foe (`fixed` to `full`). Waking
  one that lies down is new.
- **`feet()` reads the root whenever a body is not `full`**, not only when it is dead: what is read of a body's centre stands still at the other levels. `DungeonActor.limp` goes
  on meaning "out of the fight".
- **The run stirs it**, and saves that it has: at a step within 1.5 m, at a blow on it, or at a blow struck within 6 m. Its team is not told of it before.
- **Nobody is told of one that is not known.** The party's team does not sense it, and the page shows no bar and no name. A person may still walk up to it.
- **One never stirred does not hold the gate shut.** So a level always ends, and to pass them quietly is worth something.
- **The rise is the warning.** One that is stirred takes some seconds to get to its feet, and its limbs are heard on the floor as it does, so there is no wait and no cue
  of its own.

**The dead** are the skeleton as he is in the Rootbound Crypt, 2 HP with empty hands. Two in a level to begin with, on 3 by 3 cells of clear floor, 1 m from any tomb or
wall: a body beside bones or a wall gets up badly (`docs/approaches.md`). They fight on the bandits' side, since a run has two sides.

**A sleeping bandit** is the same post with `known: true`: he lies by the fire, is seen for what he is, and can be struck first. One camp in three has one.

**Done when** 20 of each, on bare floor, are up within 30 s in at least 16, read by the hub's `/tasks/robbed`. `--relay 127` holds with one lying, one stirring and
one up. The starts of step 4 are played again and none sticks. Whichever of the two misses the bar stays out of the default level, and this section says why.

**Read**: the sleeping bandit is up in 20 of 20, in about 5 s, and is in the level. The skeleton is up in 11 of 20 from its back and 6 of 20 from its side, so the dead are
a choice of the menu, off by default. Its own ways up are what is short, and they are work on the skeleton, which `hub/focus.json` leaves out for now. Each was
stirred alone, away from everybody, by a script and not by the hub's route, which the running hub does not have yet.

**Look for**: are they taken for bones until they move; is it plain, looking back, that they could have been seen; is getting up slow enough to be frightening and
not so slow as to be funny.

## Step 8: the haul

- **What there is to take** stands where it is seen: a sword on the rack by the fire, a buckler on a tomb or an altar. Each of the map's `yields` names an item, its place and
  the groups who hold that place. Of 180 levels 173 have both, and somebody holds 152 of the bucklers.
- **At the end** the panel that says "Crypt cleared" lists what he got. There is nothing to pick up, and nothing on the way asks him to.
- **He may leave early** (`DungeonBattle.leave: "any time"`). The gate opens to one whom a person sends to it or steers there, and to all once every foe is dead. It does not
  stand open from the start: a hero shoved through it in a fight would end the level by accident. He gets what lies in the places whose foes are all
  dead, and in those nobody held, if he has seen it. If he dies he gets nothing. The verdict is then "Escaped".
- **The Level-clearer plays as before**, and only a person's order takes him out sooner. While a foe is alive neither `exit` nor `frontier` gives him the way out or any floor
  beyond the gate: `explorationGoal` answers the exit before all else, and one step past the gate ends the level.
- **What it is for**: "Next level" on that panel starts a new seed, with a choice for each hand from what he has won so far and what he came with. What he has won lasts as
  long as the page's screen does, and is not saved.

**Done when** a run cleared, one left early and one lost each show the right list, and a sword won can be carried into the next level.

## Step 9: a fresh pair of eyes, and the end

A session that did none of the work is told to refute it. It plays ten seeds of each layout, the Level-clearer leading and by hand, and looks for: a level that reads as
the Random Crypt did; a place where he is stuck; a foe who notices through a wall; a wall that hides a fight. What it finds is mended.

**It was refuted**: in 5 of the 30 levels he stayed stuck to the end. He came to his feet standing on the dead, fell again, and so on. Now
- others go through the dead once their fall has ended (`BodySense.passable`): they lie as they fell, and are nobody's to trip on or to be walled in by. Only this
  level does so. In the Rootbound Crypt and the others the dead are as they were;
- a walker shut in by fallen bodies steps over one, where it had stood for good;
- a click on the gate sends him out by it, and the gate opens only to one sent or steered past it, not to one told anything at all near it;
- nobody waits within 3 m of the gate, and the rounds keep out of sight of the start where some can;
- what hangs on a rack is on one that the camera sees the front of;
- a shout does not wake the dead.

Then [the crypt's art](../art/crypt.md) and [the architecture](../architecture.md#command) say what is there, `.tmp/robbed-crypt/` goes, and this plan is deleted.

## Order

1 to 4 in turn. [Many foes](2026-12-30-many-foes.md) has its reading, its step 1, made as early as may be, and its steps 2 and 3 done before step 6 here. 5 needs 3 alone. 6 needs 4. 7 and 8 need 6 and not each other.

## Not in this plan

- **How hard it is, and companions.** The balance is worked on later, once there is a level to balance.
- **Bandits against the dead.** A run has two sides, and a Mind's foes are the other side. The best next thing after this plan.
- **Big and quick bandits.** A body of another size plays the Warrior's strikes as measured on him. How they hold up is a reading for the hub.
- **Thrown stones, captives, rats at the food.** Each is a plan of its own.
- **Bandits with weapons.** The focus is on empty hands, and that is the owner's to change.

## What the owner may want to turn round

- One walks through the dead here, as in most games of the kind. It could be a choice in the menu.
- The way out opens before all are dead only to one a person sends or steers to it.
- The dead that were never stirred do not count as foes left alive.
- His life is whole again at each new level, as today.
- All three layouts stay pickable. Which one is best is seen in play.

# The Robbed Crypt can be won by using the building

**Planned 2027-01-01. Not begun.**

## What was asked for

The owner's words, and the whole of what "done" means.

1. "there should be a safe start, not moving when you enter the level shouldn't result in being attacked"
2. "if you walk around, you wake all of the enemies, and they come after you with no way to single them out, and you lose"
3. "i want to think about environmental elements that would allow to win -- one obvious thing is doorway or corridors or something like that, but i want to get much
   more creative than this"
4. Of the ideas then put to them: "i like most of these". Of bringing down an arch: "i like the idea, but i'm not sure how to specifically do that". Of playing dead: "no,
   that's too passive for this game".
5. Of this plan: "doors are ok, i just want additional complexity layered on top of traditional rooms and doors and hallways".

So **rooms, doors and hallways are the ground layer** (step 1), and fire, the dead and the deadfall lie on top of it (steps 2 to 4). None of them stands in for a door.

The art, the story and the foes stay as they are. So does every number of HP.

## What is wrong today

Read on 2027-01-01 from the maps, and from idle starts played in Node (hero and foes with empty hands).

| Reading | Found |
| --- | --- |
| The patrol's way lets him notice one who stands at the start | 35 of 240 levels |
| A hero who does nothing for 40 s is noticed | 5 of 24 levels, each time by the patrol; twice 4 foes came within 8 s |
| Foes within a shout (8 m, clear line) of another group | about half |
| An area holds two groups | 95 of 120 levels |
| **Were there no shouts, each group could be met alone, in some order** | **117 of 120 levels** |

- **The shout is the fault, and not where they stand.** The building already lets him come at each group alone, and the shout takes that away.
- **They do not let go.** One who is roused sees all round, and searches 7 s after he last saw him. There is no distance at which he gives up.
- **There is no door and no hallway.** Every arch is a door that is open from the start, and the areas lie wall to wall. The Random Crypt has doors that shut out sight, are drawn,
  and open as somebody comes near; here only the gate is one.
- **The four who chase are topped up.** As one falls, the next group may be called.

## Rules

- **One way to use a thing.** What he can use is a *fixture* of the map. A click sends him to the place it is used from, and there he uses it. Foes use fixtures by the same code.
- **The run decides, the page draws.** What a fixture does is in the run's state, saved and replayed. The page is told of it in the news, as it is of doors.
- **No foe is tuned to make a level winnable.** The level and the fixtures do it.
- Each step is a commit that plays by itself. Checks for all: `npm run check`, `npm test`, `npm run build`, a look in the browser, and the fingerprint with each case it moves
  named. `crypt fight, robbed` and `crypts, robbed` will move. Steps that add to what a run remembers also take `--relay 127`.
- A rule of the level is one that **refuses** a building, which is then drawn again. How long a level takes to make is read before and after: under 2 s for 95 in 100.

## Step 1: rooms, doors and a hallway, a safe start, and groups that are apart

The ground layer, in `shell.ts` and `cut.ts`:

- **Doors.** About half the arches hold a closed door, drawn by the seed. It is the door the game has: nobody sees, shouts or shines through it, and it opens to anybody who comes within
  2.5 m. Nobody waits within 3 m of one, or he would open it himself. The other arches stay open, as do the wide ways with columns and the broken walls.
- **A hallway** in the Halls layout: a strip 3 m wide through the building, with rooms on both sides that open on it. In it they come at him two abreast at the most. Burrows and Blocks keep their shapes, and get the doors.
- The rules below are asked with every door open, since a door once opened hides nobody. Closed ones then only make it easier.

The start and the groups, in `posts.ts` and `shell.ts`:

- **The area he comes in by belongs to nobody.** Nobody waits in it, no patrol's way enters it, and nobody notices any of its floor from his post or his way. The draw that lets
  a patrol pass the start when no other is found (`rounds(false)`) goes.
- **Its way in is a door, or is narrow**, as the seed draws. Where it is narrow, one heap of fallen stone stands in the arch, set into the wall at one side, and leaves 1.5 m: enough for one body (`LEVEL.clearance` asks 1.3). It is the
  `cluster` piece that already closes a fallen arch. There is one such way, so nobody comes at him from behind.
- **One group to an area.** With fewer areas than groups, there are fewer foes: about 7 in place of 9. The patrol is a group of his own and crosses areas.
- **Each group can be met alone**, in some order, by one who sets out from the start: the reading in the table, made a rule.

In `watch.ts` and `mob.ts`:

- **A shout does not leave the area.** It reaches only those the map puts in the same area, so with one group to an area it reaches a passing patrol and nobody else.
- **They give up.** One farther than `leash` (12 m, set by eye) from his post goes back to it, unless his foe is within 3 m of him.
- **One man looks.** A new thing a watch can do: where something is odd, the nearest of one group who could see it goes there, and the others stay. If he has not come back to his
  post after 15 s, two go. Nothing sets it off before step 2, so it is built there.

**Done when** every Halls level has its hallway and every level at least two closed doors; over 240 levels, no post or way notices the start's area and every level passes the rule of groups apart; 24 idle starts of 40 s are all left alone; and in the browser
I have walked to one group, fought it, and nobody else came.

**It is then tried to be proved wrong** by a fresh reader given this step and the code: a seed where somebody comes to an idle hero, or where one fight calls a second group.

## Step 2: fixtures, and the first two of them: doors and fire

**The fixture** (`src/game/dungeon/fixtures.ts`), one short file:

- `DungeonMap.fixtures`: each has an id, a kind (`door` and `fire`, later `tomb` and `deadfall`), where it is, and the place it is used from.
- A command `{ kind: "use", fixture }` beside `go` and `attack`. He walks there as `go` has him walk, faces it, and it is done when he has stood there for the kind's time. A foe's
  Commander gives the same as an objective.
- The run keeps what each is now (`burning` or `out`), and one function with a case for each kind says what using it does.
- The page: a fixture under the pointer is ringed in chalk as a foe is, and a click uses it. A click on a foe comes first. Where the pointer aims the fighter, a click orders
  nothing, so the key **E** uses the nearest fixture within 2 m, in every control mode.

**A door can be shut**, at once, by one who has gone through it. It hides him, and it holds up who comes after: a door that was shut on somebody opens to him only when he has stood at it for
1.5 s. So a doorway is a place to stand and fight one at a time, and a shut door is a lead of a second or two. It does not shut on anybody who stands in it. What is kept of who sees what
(`sightIndex`) was made for doors that only open, so it is made again when one shuts.

**Light decides what is noticed**:

- Floor within 5 m of a burning fire along a clear line is lit. That is about two thirds of the floor today, from 6 or 7 fires a level.
- One who stands on lit floor is noticed as now: 8 m ahead, 3 m around. **On dark floor, 3 m every way.** One who is already after him sees him at 5 m there and not 8, so the dark
  is also a way to shake them off.
- The fires move from the plan to the map, as what is noticed is the game's and not the drawing's.

**Putting one out** takes 1 s beside it. Then one man of the group that could see it comes to light it again (step 1's rule), alone, into the dark. He takes 3 s, and is
busy with his back to the room. The camp's own fire can be put out too, by one who dares.

**What the page does**: a fire put out keeps its light at no strength. It is not taken away, since the stone's shader is made for the number of lights there are. Its flame is hidden, its sound stops, and
smoke rises for a few seconds. **The dark must look dark**: I look at lit and dark floor side by side, with the lantern that lights the hero, and turn that lantern down on dark
floor if the two cannot be told apart.

**Done when**, in the browser, I have drawn one man from a group of three by a fire, fought him alone and then had the other two; and the same walk with the fire burning is
noticed. In Node: 20 levels, one fire put out in each, and how many came is counted. It is one in each.

## Step 3: the dead against the robbers

Today the dead are skeletons among the tombs who lie until somebody is within 1.5 m or a blow lands near, and then fight the hero beside the bandits.

- **They are a side of their own.** The sides of a run become three: the party, the robbers and the dead. Who is a foe of whom is already asked by "another side than mine" in the blows and the
  body levels. What assumes two is the run's two teams, the page's colours and its list of foes. The dead are led by a mob: each goes for the nearest of anybody living.
- **The robbers fight them.** To a watch they are foes like him.
- **A tomb is a fixture.** He shoves its lid for 1.5 s. It grinds, which is odd to any group within 8 m, and the dead of that tomb get up 3 s later. So he has time to
  be gone, and the man who comes to look finds them.
- **The seed puts them there**: two at one robbed tomb near the camp, in any level that has one. The setup's choice of how many dead stays, and its default with it until this step is
  proven, when the default becomes two.
- **The gate** opens when every robber is dead. The dead keep nobody in.

**How many fight at once** may now be 7: four robbers, two dead and him. Five foes and he already took 8.4 ms a step on the laptop, which is all there is. So the step is
timed with 7. Where it does not hold 120 a second, the cap of four counts the robbers and the dead together.

**Done when** I have watched, in the browser, a fight between the two that he took no part in, and walked past it; and one where I was slow and they came for me.

## Step 4: the deadfall, which is how an arch comes down

**What it is**: the robbers fear being followed, so they have rigged the way to their camp. Two timber posts and a beam stand in an arch, with loose stone stacked on top. A rope runs from
one post to a stake in the floor 2.5 m from the arch. Pull the rope, the post goes, and the stone comes down in the arch.

It is made of timber and stands free because the game cuts the near walls down to knee height, so an arch's own top is mostly not drawn. This stands whole, as the
columns do, and is seen through as they are. One look says what it will do.

**How it plays**

- One click on the stake or the rope: he runs through the arch, pulls for .4 s, and .6 s later the stone falls. The posts creak in between.
- The man at his heels is through already. Those behind him are under it, or shut out on the far side. So it **splits a group**, and he fights one.
- With a longer lead it lands on the first. Pulled as the patrol passes, it lands on him.
- He must be on the stake's side. It is on the side away from the camp, so it serves one who runs from there.
- It is his loss as well: the way is shut for good.

**How it is made**

- **The stones are bodies of one part** with no Mind, as the lab's hung dummy is, held still (`setFixed`) from the start of the level and let go when the rope is pulled. So wounds, sounds, saves and the drawn frames
  take them as they take any body. They are of a side of their own, and hurt whoever they land on, him too.
- There are 8 of them, each about .6 m long, in a 3 m arch, 2.3 m up. Each weighs 60 kg. Real stone of that size weighs more, but the solver cannot rest 250 kg on a hand, and
  the code says so.
- **What it does to a man** is what the rules give. My estimate is 1 to 2 HP of 6 from a stone on the head, and he is knocked down. That is read before anything is changed, and the
  rules of wounds are not bent for it.
- When they have lain 3 s they are held still where they are. The arch is then an obstacle to every route, and everybody finds another way. Nothing new is put where a man may be lying.
- **A level has one at most**, in an arch whose loss leaves every area reached and the gate too: the rule `exchange` keeps for a collapse today. It is never an arch with a door. Where no arch will do, there is none.

**It is built in this order**, each looked at before the next:

1. The stones alone, in Node and then in the browser: 8 held over an arch and dropped on nobody, on a standing man, and on one lying down. 20 drops of each. They come to rest in
   2 s, nobody is thrown or left inside a stone, and the life taken is listed. **If they cannot be made to rest on a man**, those under it are
   struck as they fall and the stones then pass through them, as the dead are passed through.
2. The routes: with the arch shut, all find their way round, and a man under it gets up and out.
3. The timber frame, the rope and the stake, made with the crypt's kit (`scripts/dungeon/build-kit.py`).
4. Its place in the level, and the click.

**Done when** I have been chased by three, pulled it, and fought one; and 20 chases in Node say how many it caught, how many it shut out and how many were through.

## What is not in this plan

- **Playing dead**: refused by the owner.
- **The Level-clearer using any of it.** Where the hero goes on by himself he fights as he does today. It is worth doing once a person has shown which of the three wins fights.
- **A gesture for using a thing.** He stands at it for its time. If that looks wrong when I watch it, a hand that reaches is made after step 2, once for every kind.
- **Foes who find their dead**, a bar or a lock on a door, and oil that burns.

## Order

1, 2, 3, 4. Steps 3 and 4 need the fixture of step 2 and nothing of each other, so either may go first if the other is stuck. What lasts goes to
[the architecture](../architecture.md#a-lived-in-level), and this plan is deleted when step 4 lands.

# His feet take account of what lies on the ground

**Planned 2026-12-26.** The owner, having watched the Rootbound Crypt: "many other times he fell because he was walking next to a
fallen skeleton, and his feet would not consider the skeleton". Agreed the same night: built in balance, as a setting off by default.

## The fault

The way to a place goes round a body lying; the steps on it do not read one. Balance (`src/control/balance/`) puts each landing within
the leg's reach (`reachableStep`) and off the other foot (`clearOfBearer`), and knows of nothing else on the ground. A step that leaves
the way, a catch or a kick's foot coming down, lands on whatever is there.

Of 255 falls in 144 starts of the crypt with the way round each limb (`ed7537e8c`), a foot was on a body lying or against it for
certain as he began to go down in 66, the traces cannot tell in 64, and none was in 119; 6 have no such moment. In 45 of the 66 he had
lost life in the second before, so a blow had a part. Outside a kick a step brought the foot there 14 times of 34, it was there
already in 5, and in 15 it was no sole that touched. **What a better landing could mend is at most 65 to 80 of the 255.**

## The change

One rule in balance, for every landing, whoever asked the step: a walk's, a catch, the one that ends a walk, a skill's placed foot.

- **Balance is told shapes, not bodies.** What lies about the feet comes to it with its goal, as shapes in the world. It reads no
  senses and names no body, foe or level. One place gives them, for whatever skill has the legs: first the bodies lying, by the
  colliders the way already reads (`stepObstacle`).
- **The landing** is the wanted one where the sole is clear there; else the nearest place to it that is clear, within the leg's reach,
  off the other foot, and where the step after still catches him. A place taken is kept while it stays clear, so a step under way does
  not flicker between two; and a foot in the air goes back to the wanted one, even with the body gone, only if there is time.
- **A foot moved from the place asked counts as placed there** while it stands where it was sent. Else he is asked for that place again
  and steps on the spot for as long as the body covers it, which he did, 12 to 14 steps in 10 s.
- **The lift** takes the sole over what its path crosses, as high as the leg can within the step's time. The path comes no nearer a
  thing than the foot already stands to it where it lifts. A place no lift takes the foot to ranks after every one some lift does, so
  what it cannot pass over it lands short of; bending the path round a thing is left out.
- **With no clear place in reach** the step is the one it is today: staying up comes before a clean footing.
- **It is a setting of the balance a character holds**, its default unmoved. Off, nothing differs.

It is not a new balance, a new gait or a rule of the walk alone. The kick's own swing is no step and is left alone. A skill that
steps its own motor, as getting up does, is not told what lies there. Fixed solids are left to the way.

**What it cannot do.** A swing of .3 s lifts the foot about .16 m, so a thing .2 m high is not stepped over: of 24 walks across fixed
bars that high all 24 fell with it and without.

## Tried as it was built

These were played from an agent's shell on code not committed. They guided the rule and decide nothing.

- Bars drawn across his way that nothing touches, to see the steps alone: the first rule threw him 6 times in 12, for none without it.
  Asking that the step after still catches him brought that to 1 in 48.
- Fixed bars .1 m high: 24 of 24 fell without it, 17 with it.
- Straight on through a limp skeleton: 109 of 312 fell with the first rule and 87 without. It is what the way never asks, and the
  worst of what a landing can do.
- A walk with a limb partly in his lane, 993 pairs: 57 fell with it and 50 without (39 mended, 46 new, p .52), and he landed on the body
  281 times for 266. The rule was finding no place: in 212 of 608 such steps the foot already stood within its clearance of the body, so every
  way out was refused. That is mended (the way ranks places, and may come as near as the foot stands); the pairs were not played again.

**Not shown:** a foot moved in the air going back to the wanted place. With the thing taken away at five moments of a swing it kept its
place each time, as there was no time to go back.

## Read, each before the next

1. **Off, the fingerprint moves in no case.** On, with nothing lying near, it moves in none either.
2. **He leaves a body that lies by his feet** (the Locomotion drill's `leave`: a limp skeleton within a step of him, any way round, and a
   place 2 m off any way), 2,400 pairs, `footfalls` against `thrown`, which differ in this alone. None of them chose the rule. Both
   measures stop at his first fall.
   - First, his landings on the body: a quarter fewer or better over all trials, p under .05 by swapping the two of a pair at random
     10,000 times, on the landings on the body a trial. Of all his landings the share on the body must be lower too, as a man who falls
     early takes fewer steps. If not, the rule does not do its work, and it comes out.
   - Then his falls, by a sign test on the pairs where one of the two fell: fewer at p under .05 is a gain, and he goes on to the next
     reading; more at p under .05, or a third more, is a harm; anything else is no evidence. On a harm or no evidence it comes out. With
     85 pairs in 1,000 differing, as the 993 had it, 2,300 pairs show a third more falls 4 times in 5.

   Someone who did not make it looks at the strips.
3. **Its cost** a step of the game: mean, slowest tenth and the slowest step, with none, one and three lying, and with no clear place in
   reach, where every place is tried.
4. **The moments before the crypt's own falls**, played on from there with it on and off.
5. **144 starts of the crypt**, on and off, all else the same. What decides is falls a start; then wins with no gap over 10 s, and wins.
   Two runs of these starts under two settings differ by 2.0 falls a start (standard deviation; 2.23 falls a start on main). So 144 show a
   change of .33 beyond chance and one of .47 4 times in 5. All a landing could mend is .45 to .55 a start, so 144 may well miss a
   true gain of half that; 576 would show .23 4 times in 5. How many are played is settled before the first.
6. **300 ordinary bouts**, on and off: no more falls and no fewer wins than chance allows.

What each reading must show is written with its numbers before it is played. One that fails is reported, not played again until it
passes.

## To read next

- **A foot down on a body where no clear place was in reach.** `groundContact` (`src/control/support.ts`) counts only what is fixed,
  so a sole borne by a body lying is not yet a foot on the ground to the balance.
- **One step ahead may be too late.** Where the rule first acted, the foot already stood beside the limb. The plan for
  [turning in planned steps](2026-12-26-turn.md) gives each step ahead its own place, and keeping off a body may belong there. A
  supposition: nothing is built for it.

## Not in this plan

Falls clear of any body: their cause is being read, and a change for them is a plan of its own. Other bodies than the empty-handed
Warrior are not tuned for.

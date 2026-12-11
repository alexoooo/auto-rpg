# Footwork and the low attack

**Begun 2026-12-07. The ledger is built (step 1) and read after each of two changes; the low
kick's bar is not met and no footwork is changed yet. Since 2026-12-08 the work is
[the walk](#the-focus-the-walk) alone; [its baseline](#the-walks-baseline) is read.** It is
the work after the head
punch ([the cheaper proxy's plan](2026-12-06-a-cheaper-proxy-for-fights.md) holds that one, and
the tiers this plan's changes are read on). It folds in the low kick's plan (begun 2026-12-05; its
whole text in Git at `c9fe49410`, `docs/plans/2026-12-05-low-kick.md`): its bar is one of this
plan's measures, its open findings are below, and what its task tried is in
[the approaches](../approaches.md#unarmed-strikes) and [their Minds](../approaches.md#minds).
What each approach to travel has done and has not is [the approaches' Travel](../approaches.md#travel);
nothing there is repeated here.

## The focus: the walk

The owner, 2026-12-08: "i only suggested the man-vs-skeleton because i though it would be a good
way to exercise the footwork and low kick. these issues are entangled, i am happy to just select
one thing to focus on properly." The one thing is **the empty-handed man's walk**: how he places
his feet and carries his trunk while he travels, so that he stops stubbing, toppling and falling
with nothing touching him, and travels where the Mind asks without walking backwards. It is the
owner's first and longest complaint, it is under every other line (the low kick stands on it, and
a blow on the way is thrown from it), and nothing of it has been changed yet. Its measures: a
fresh looker on strips of a plain walk and a turn (none drawn yet), falls with nothing touching
and the stubs (to be counted), and the man's mirror, the walk changed against the walk as it is.

### The walk's baseline

Read 2026-12-08, the game's code as at `db4dc7ce8` (the commits since touch only the hub's
readings). The Arena's Warrior (`option-tuned-4c8515`, the configuration
[below](#where-it-stands-for-whoever-takes-it-up)) against itself and against the Skeleton
(`option-standard-57d140`), 22 bouts each, the league's gaps from both sides (`POST /lapses`;
the record's lapses fact of `cb3f6aa26`, read at `b447244c0`). Each a bout's mean with its error;
a count is of all 22 bouts.

| The walk's line | Against itself | Against the Skeleton |
| --- | --- | --- |
| A bout, s | 33.0 ± 3.0 | 67.4 ± 6.5 |
| Falls a bout; with nothing touching | 0.23 ± 0.11; 0.14 ± 0.08 | 0.59 ± 0.17; 0.32 ± 0.17 |
| Stubs a bout; a minute up | 0.82 ± 0.18; 1.9 ± 0.4 | 1.32 ± 0.30; 1.4 ± 0.3 |
| Falls within a second of a stub | 1 of 5 | 2 of 13 |
| Its feet's landings a bout | 74 ± 5 | 93 ± 6 |
| Seconds forward; sideways; backward | 6.8; 3.9; 2.30 ± 0.26 | 12.8; 4.5; 1.09 ± 0.20 |
| Backward with the foe behind, s | 0.02 ± 0.01 | 0.12 ± 0.05 |
| Changes of what its Mind runs, a second up | 5.3 ± 0.2 | 3.2 ± 0.3 |
| The same in the two seconds before a fall with nothing touching | 14 ± 2.5 | 5.1 ± 1.2 |

The Skeleton itself, against the Warrior: 1.32 ± 0.15 falls a bout, 1.86 ± 0.30 stubs (7.1 a
minute up). Every fall with nothing touching in the mirror came on a walk to a kick's window;
against the Skeleton, three of seven in a back step.

- **A stub is a foot that slides along the ground once on it.** Counted in the lapses
  (`hub/lapses.mjs`, `2850ca034` and `b447244c0`): each touch of a foot (off the ground under
  0.05 s is the same touch) and how far its sole's middle went from where it met the ground
  while the ground bore it; past 0.25 m, a stub. Set by three fresh lookers on thirty touches
  drawn close (`POST /strips` with `scale` 300, each foot coloured, a mark at its toe, the
  ground ticked every 0.1 m). The plan's first definition, a foot meeting the ground fast,
  failed: ten landings from 0.8 to 5.2 m/s held no stub, and how far a step met the ground from
  its aim (to 0.8 m) told none apart either. How far it slid did: every touch that slid 0.3 m
  or more was a swing foot dragged flat or heel first along the floor (0.31 to 0.89 m); every
  one under 0.1 m a step set down that held its place to about a centimetre; from 0.1 to
  0.25 m a toe that caught and skidded and a kicking toe poking the floor sat beside steps
  that slid in as they landed. So the line counts what was always a stub, and a toe's brief
  catch is not counted; the lapses' `slid` gives the whole spread. A dragged swing foot is
  what the owner's stub looks like here: the foot barely lifts (under 1 to 2 cm) and skates.
- **A looker's verdict on the walk and the turn: no, and no.** A fresh agent on the mirror's
  walk in from 5 m (0 to 3 s) and on the Warrior walking round the Skeleton lying (3.4 to
  6.4 s), each 16 panels from the side; the faults it named, largest first:
  1. *A crouch, "sitting" while it walks*: the knees 0.15 to 0.3 m ahead of the feet, the hips
     behind the knees, the trunk upright or tilted back, the leg a "Z"; no straight stance leg
     under the body at mid-stance. The head is never ahead of the feet. Against the owner's
     "about to topple forward", what is drawn is a crouch with the trunk back.
  2. *A shuffle*: the feet together, their soles overlapping front to back in most panels;
     real strides (0.45 to 0.6 m) only at the end of the walk in. Turning, steps under 0.25 m
     about 0.2 s apart.
  3. *Feet set on end*: a lifted foot toe-down low behind the stance shin; turning, one foot
     standing on its toe.
  4. *A stiff straddle while turning*: both legs straight, one splayed 0.4 to 0.5 m sideways
     on its toe, at 0.09 m/s.
  5. *The back step folds*: the head drops 0.5 m and the trunk pitches over bent knees (the
     strip ends there; that bout's Warrior was down at 7.5 s).
  6. *The rhythm*: irregular walking in (one foot bearing 0.4 s), a step every panel turning.
  7. *The pace and the pick*: 0.2 to 0.4 m/s for the first 1.4 s from a stand; moving at
     0.4 to 1.1 m/s while its Mind says "hold"; the pick flipping run, hold, staggered every
     panel or two; the pelvis swinging about ±14° walking straight at the foe.

  What looked right: walking in, the last two steps (0.5 to 0.6 m strides, the front shin
  upright, the trunk up, the feet flat), a steady guard and a steady head height.
- **What the close strips do not show**: the toes are not drawn (a foot's touch can be just
  ahead of its drawn toe end); the facts' feet borne lag or lead the drawing by about a panel;
  a side view hides a foot crossing or dragging sideways.

What follows, largest first by the looker and the counts: the crouch, the short shuffling
step, the swing that does not clear the ground (the stubs), the turn by a straddle, the back
step's fold, and the walk's slow start. Each a change of its own, read on the lines above and
the man's mirror.

### The crouch: where it comes from

Read in code, in a strip's facts (the walk in again, each panel's height, lean and leg angles,
`e9d5cbd08`) and in a trace of the legs' goal through that walk in, 2026-12-08. Walking in, the
Warrior's centre of mass is only 0.05 to 0.09 m under the height it stands at in the reference
pose, yet its bearing knee is bent 0.6 to 1.2 rad and its ankle dorsiflexed about 0.6 rad,
through every step; a person's knee at mid-stance is bent about 0.1 to 0.3 rad. A leg's height
falls with the cosine of half its knee's bend, so a hip held even 2.5 cm low over a foot under it
takes a knee bent near 0.5 rad, and 5 cm near 0.7; with the trunk held upright (`aimRoot`) the
hip stays over the foot, so the shank tips forward and the thigh back: the knees ahead of the
feet, the hips behind them, the "Z". No hip hinge is needed for it, and none would mend it.

**The cause is the height the legs ask the stance for, not the stance's own limits.** Traced, the
walk's crouch (`paceToward`) is 0 through the walk in and the legs' reach caps almost never bind:
the plan holds the goal's height. That height (`stanceLegs`, `src/skills/locomotion/shared/locomotion.ts`) is:

1. the carriage's `lower` under the reference height (0.03 m square, 0.1 staggered), held walking
   as standing: before the first gait change (0.2 to 0.6 s) the walk in is 0.004 to 0.024 m under
   and its knees reach 0.5 rad;
2. less, after each gait change, a rise from where the centre of mass is: Move resumes the gait it
   changes to (`move.ts`), and a resumed walk asks the height the centre of mass is at, rising to
   its own over `RISING_SECONDS` 1.3 s, as a body getting up from a crouch does. The Mind changes
   gait (the run, the staggered walk, the quick start) every 0.25 to 0.5 s, 18 resumes between the two bodies in the first
   6 s of the mirror, so no rise completes: the goal stays 0.02 to 0.08 m under the carriage's
   (0.829 to 0.97 where the carriage's is 0.984).

A first change built on a reading of the code alone, `stance/vault` (`a2bb7a600`: the bearing
leg's arc in place of the step's lowest height), changes the walk in by nothing to four places,
since the limit it lifts does not bind; its 44 bouts read 0.73±0.25 falls a bout in the mirror
against the old walk (0.23±0.11 the old) and 0.50±0.14 against the Skeleton (0.59±0.17). It is
replaced by the change below.

The change: the walk holds its own height, not the carriage's lowering, which is a standing
pose's, as the walk keeps the carriage's width and not its stagger; and a gait change goes on
from the height the walk was asked, not from where the centre of mass dipped. One cause, the
height asked, in two places, each read apart. The shuffle is not this: its steps are short for
the gait's fixed step time (0.3 s swing and 0.08 s double support, at the Mind's 0.4 to 1.1 m/s),
a change of its own. The trunk's lean back (the head 0.03 to 0.13 rad behind the soles) is held
by `aimRoot` and the spine's posture, also apart.

#### The walk at its own height (`stance/upright`)

A stance variation, pickable in the game as a character's stance: walking, the legs give the
stance the body's height in its reference pose beside the carriage's (`StanceGoal.upright`), and
a stance that walks upright holds it, less what its steps need (`heightLimits`'s reach and the
walk's crouch). Standing, and wherever a height is asked, the carriage's or the asked height holds.
The stance as it is takes the same path as before. Read 2026-12-08, 44 bouts by the hub, the
Warrior holding it (`option-tuned-b57fa8`, the record's second reading of it: the first, at
`6e198263f`, ran a smoothstep whose product was taken in another order, the same walk in and
9 of 22 won in the mirror) against the walk as it is (`option-tuned-4c8515`, the
man's mirror) and against the Skeleton, beside the baseline above:

| | the mirror: baseline | upright | the Skeleton: baseline | upright |
| --- | --- | --- | --- | --- |
| won | 11 of 22 | 11 of 22 | 21 of 22 | 22 of 22 |
| falls a bout | 0.23 ± 0.11 | 0.46 ± 0.16 | 0.59 ± 0.17 | 0.64 ± 0.15 |
| of them with nothing touching | 0.14 ± 0.08 | 0.32 ± 0.14 | 0.32 ± 0.17 | 0.27 ± 0.10 |
| stubs a bout | 0.82 ± 0.18 | 1.36 ± 0.29 | 1.32 ± 0.30 | 2.04 ± 0.27 |
| falls within 1 s of a stub | 1 of 5 | 2 of 10 | 2 of 13 | 3 of 14 |
| landings a bout | 74 ± 5 | 75 ± 8 | 93 ± 6 | 118 ± 7 |
| backward, s a bout | 2.30 ± 0.26 | 2.12 ± 0.32 | 1.09 ± 0.20 | 1.42 ± 0.26 |
| picks a second | 5.3 ± 0.2 | 5.0 ± 0.3 | 3.2 ± 0.3 | 3.2 ± 0.2 |

The walk in's knees, 2 to 3 s, are bent 0 to 0.35 rad (0.6 to 0.85 the walk as it is); from 0.8
to 1.6 s they are still bent 0.5 to 1.3, while the rise after the learned run's resume lasts (the
second place, not yet changed). A fresh looker, blind to which was which, on the walk in and the
turn: the upright walk the more like a person both times, narrowly walking in ("about 55/45": its
legs "much straighter", "a believable mid-stride", against "a deep knees-out crouch the whole
way") and moderately in the turn ("at a human height with an upright trunk", against "the same
crouch in all 16 panels ... one frozen pose sliding about"); neither yet looks like a person
walking. Its own faults by the looker: the trunk pitched 15 to 20° forward walking in, "like
falling forward and catching it with the feet"; the legs near locked standing about, feet together;
the knees coming together, feet overlapping; short uneven steps.

It fights as well (the mirror's 11 of 22, the Skeleton's 22 of 22) and
falls and stubs more, why not yet read (a swing under a higher hip is one guess, not a finding); the
stubs are the next fault by size, read on this walk and the old.
Kept pickable beside the stance as it is; the Arena's Warrior keeps `stance/stance` until the
owner sees both.

`stance/vault`, replaced by `stance/upright` in the same commit, read the same as `stance/stance`
to four places on the walk in; it was selectable and measured, and its removal is the owner's to
hear (the guide's note to the owner).

**Why upright falls and stubs more**, read 2026-12-08 (strips of its stubs and falls with nothing
touching, a fresh looker on them, and traces of the walk in):

1. *A fault of the change itself, mended*: a skill that moves the goal's height after the legs
   (the learned run adds its own height action) kept the walk's height stale, and the upright
   stance held that, throwing the run's away. The walk's height is now carried as how far the
   goal is lowered for the carriage (`StanceGoal.lowered`), over whatever height the goal has.
   With it the walk ins that fell at 1.7 to 1.8 s in the mirror stand (three redrawn); read again,
   44 bouts: won 9 of 22 and 22 of 22; falls 0.50 ± 0.17 and 0.36 ± 0.10 (0.23 and 0.59 the walk
   as it is), with nothing touching 0.18 ± 0.08 and 0.09 ± 0.06 (0.14 and 0.32); stubs 1.50 ± 0.25
   and 2.23 ± 0.50 (0.82 and 1.32).
2. *The stubs and falls left*: 22 of upright's 82 stubs come in the walk in's first 6 s. A fresh
   looker on six of them and four of its falls: the stubs are mostly the trailing foot "dragged,
   not lifted" at the start of its swing, arriving beside the other foot, after which the man
   "stands feet-together for a long time"; the swing before is often "a very high heel kick
   behind"; and three of the four falls go "backward or straight down into a sit", with no step
   back to catch them (the fourth pitches forward over the Skeleton lying under it). Traced
   through one such walk in (the mirror at 4 m), the stance is not running from 0.66 to 1.41 s:
   walk-run's run has taken the legs (the Mind asks a run's speed and a foot has landed), and from
   the straight-legged body its cycle sinks the centre of mass 12 to 17 cm in 0.1 s, a knee at
   1.5 rad, twice, going 0.15 to 0.4 m/s; it hands the legs back after its landings, and the walk
   resumed rises from the sunk height (`RISING_SECONDS`). The walk as it is, in the same bout,
   has not run by 1.4 s: it steps on, its centre of mass 0.94 to 0.99 m over the soles.

So the cost is where the upright walk meets the run: the run starts sooner from it, and its
cycle, made for the walk as it is, sinks a body that stands at its full height. The guide's guess,
the swing's 5 cm bump no longer clearing under a higher hip, is not what the strips show first;
the drag at the start of the swing comes in and after these runs, and is read once they are.

**The run's entry, and the four walks at 30 gaps**, read 2026-12-08. Walk-run enters its run
asked a way along the legs' heading, but runs only asked a way within `RUN_WAY` (0.01 rad) of the
face asked; asked a way off the face it enters a run that runs no pace, its cycle stepping in
place until it lands. Traced over bouts at four gaps, about one run a body a bout, in the walk in,
and at most gaps such a run: the walk as it is lands it in 0.06 to 0.08 s and is handed back
5 to 7 cm lower; the upright walk held two of them 0.88 and 1.58 s, sinking 12 to 17 cm twice.
So the fault is the run's entry, every body's, and costs the upright walk more. Its mend is a
variation, `walk-run/its-way` (`2de1dcb19`): the run entered only a way it runs on. The four, by
the hub at 30 gaps from both sides (60 bouts each against the walk as it is, the man's mirror, and
60 against the Skeleton), each line a bout's mean with its error:

| the Warrior holding | mirror won | falls | untouched | stubs | backward, s | Skeleton won | falls | untouched | stubs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `stance/stance`, `walk-run/walk-run` (as it is) | 30 of 60 | 0.38 ± 0.08 | 0.18 ± 0.05 | 1.12 ± 0.16 | 1.91 ± 0.16 | 60 of 60 | 0.47 ± 0.09 | 0.22 ± 0.06 | 1.80 ± 0.21 |
| `stance/stance`, `walk-run/its-way` | 30 of 60 | 0.33 ± 0.09 | 0.12 ± 0.04 | 1.07 ± 0.12 | 2.16 ± 0.16 | 60 of 60 | 0.52 ± 0.09 | 0.20 ± 0.06 | 2.53 ± 0.28 |
| `stance/upright`, `walk-run/walk-run` | 32 of 60 | 0.37 ± 0.07 | 0.20 ± 0.06 | 1.35 ± 0.18 | 2.34 ± 0.17 | 57 of 60 | 0.40 ± 0.07 | 0.18 ± 0.05 | 1.60 ± 0.19 |
| `stance/upright`, `walk-run/its-way` | 25 of 60 | 0.32 ± 0.08 | 0.13 ± 0.06 | 1.12 ± 0.18 | 2.07 ± 0.16 | 58 of 60 | 0.47 ± 0.08 | 0.27 ± 0.07 | 1.90 ± 0.23 |

Read at 30 gaps, the upright walk's cost in falls and stubs at 11 gaps is mostly gone: its
falls and untouched falls are the walk as it is's within their errors, and with `its-way` its
stubs in the mirror are too (1.12 against 1.12). The mirror's wins, ± 6 of 60 each: upright alone
32, with `its-way` 25, a cost of about one bout in eight that is a little past its error and is
the number the owner weighs against the look. `its-way` alone changes nothing in the mirror (30 of
60) and stubs more against the Skeleton (2.53 against 1.80, past the errors), not yet read. Each
is its hub task's from here (the owner, 2026-12-08: "100% of skill and Mind dvelopment work must
be done via the hub workflows"); change 2, the gait change going on from the height asked, waits
for its task.

**`stance/upright` as a hub task** (`man-stance-upright-mxf4ejff`, on the walk cell), its first
measure at `80a4e5ab0`: its drill 32 of 32, none down; its fights even with the stance as it is
(0.1286 against 0.1285, a gap of 0.0001 ± 0.0031 over 960 states). A fresh looker said it does
not look like the walk: it walks in a crouch, the knees bent under load and the hips under
standing height, sinking further mid-walk in one trial; short flat-footed steps that slide, with
no clear swing or heel-first landing; arms held in the guard; stops on one bent leg.

Read in code, not yet measured: upright takes back only the carriage's lowering (`StanceGoal.lowered`,
3 cm). Two more lowerings stand under it. One is the gait change's rise from where the hips dipped
(change 2). The other is the walk's own crouch for its steps (`GaitTuning.crouch`, up to 10 cm,
`paceToward` and `walkHeight`, `src/control/stance/gait.ts`): the hips are lowered until a step
at the pace lands within the leg's reach with `reserve` 0.9 of it spare. That crouch is sized from
the goal's height, the lowered one (`stance.ts`, `paceToward(..., goal.height - s.rise, ...)`),
while upright stands the hips over it by `lowered`, so a walk upright is held higher than the
height its steps were found to reach from. Which of the three makes the crouch the looker saw,
and by how much, is the task's next reading.

Traced on the walk cell's own trials (a lone man, option-ranked, the locomotion drill's script),
mean height and knee flexion while moving, the stance as it is against upright: walking, upright
stands at 0.98 to 1.02 m with its knees about 0.3 rad at every way and pace (the stance as it is,
0.96 to 0.99 m and 0.4 to 0.6 rad). The crouch the looker saw is the run's: forward at 2.5 m/s
both sink alike, 0.895 and 0.892 m, knees 0.75 rad, and upright does not reach a run, whose cycle
drives the legs. So it is walk-run's, every body's. The other bent knees in the strips are the
guard's standing pose before and between steps, which upright leaves as it is. The gait change's
rise (change 2) was tried for upright alone (the walk's height not risen from the dip): its probe
on the walk cell moved no trial (32 of 32, value 1.94, moved 0), and in bouts it moved within
noise, so it was reverted, not committed.

**The face a walk is read by on the run cell** (traced 2026-12-09, a lone man, option-ranked, the
travel drill's script). Its look's 32 trials are 8 forward and 8 heading at 4 m/s and 16 facing,
those whose way is off the face at 1 m/s. Every variation fails all 16 on `facing`. Walked at
1 m/s by `walk-run/its-way` (its walk asked to run only past 2 m/s), he stays up, holds 1.04 to
1.08 m/s and stops, but the root's yaw sits 0.30 to 0.33 rad off the face from the first steps.
The limit is 0.35 rad from the start through the stop, read as the root's yaw
(`src/evaluation/travel/read.ts`). That is the guard's bladed pelvis, which every bladed stance
reads, so a walk in the guard comes within 0.05 rad of the limit throughout. The drill is not
changed for it: which segment is the face is the owner's to say. The peaks of 0.6 to 0.8 rad at
the stop are not the blade but a turn the stop makes, and that is the walk and run's own to mend.

**Faults the looks share, each worked by one task.** The fresh looks of 2026-12-11 on the two
stance walks (`stance-walk/strides`, `stance/upright`) and the run (`walk-run/its-way`) named
several faults more than once. Each is worked in one task, and the others take its change when
it lands. They do not build their own.

| Fault | Worked in | What is known |
| --- | --- | --- |
| The arms held straight ahead at every trial's start, before the guard forms | the stance walks | seen in all three looks; every walk shows it |
| The guard's crouch, read as "a seated squat" | the stance walks | planned, not a sink: the staggered carriage's lower of 0.1 m, set by hand, held to 4 mm; a source for a fighter's guard knee is sought |
| The guard held up through travel, no arm swing | the stance walks | one share of the guard against the swing (`StanceReading.opened`), which the run's arms take too |
| Strip 2 of each walk's look, a turn of 45 degrees, is the run's turn, not the walk's | the run | the turn case asks the fastest gait, the run; its fall is the run held to its envelope across the way asked as it turns |
| The stop from speed | the run | its braking stance vaults over a straight knee and pitches the trunk forward |

A look of a stance walk is told that its strip 2 is the run.

The low kick's bar and the Mind's prices against the Skeleton are not worked meanwhile. Their
findings stay below as they stand; the Skeleton's bouts are one more reading of the walk, not its
goal. (The three mirrors the brings were fitted on are in the record of the desktop,
`DESKTOP-39FTBUU`, so the brings' fit named below can be run there, not on the laptop.)

## Where it stands, for whoever takes it up

Written 2026-12-08 on the laptop (`ao-d2`), before the focus above.

- **The bar is not met.** The Warrior holding the low kick knocks the Skeleton out within 60 s
  in 5 of 22 bouts (75% is asked); the Arena's own Warrior, which holds the front kick and not
  the low kick, in 9 of 22. Both on the game at `37bf04a0e`
  ([read again after each change](#read-again-after-each-change)).
- **What is landed**: the ledger (the hub's lapses and strips, step 1); a hold that no longer
  backs off a foe lying (`33b83bf41`); every body's Mind keeping its target a while and reading
  no measured switch costs (`37bf04a0e`); the presets that leave one measured reading out
  (`option-tuned-without-<reading>`, `option-tuned-with-switches`); the hub's measuring route
  (`POST /measures`, `23c872508`). Nothing of footwork itself is changed.
- **What the readings say**
  ([what a blow at the Skeleton takes](#what-a-blow-at-the-skeleton-takes)): the Skeleton is
  down by 6 s and lies 46 s of a bout; every knockout is of it standing; beside it lying the
  Warrior holds and back steps, lets go more than half the kicks it begins, and falls after one
  kick in six it sees through. That section ends with the four things not tried, in order.
- **Reading a change.** On the hub (`npm run hub`; on this laptop always with
  its lanes at half, `setx AUTO_RPG_LANES 50%`), `POST /lapses { "by", "fighter": <a Warrior>, "opponents":
  ["option-standard-57d140"] }` plays that Warrior's 22 bouts against the Skeleton, a few
  minutes, and with the Warrior itself among the opponents its mirror too. Neither Warrior is a
  fighter of the record, so each is given whole. The Arena's own (the hub names it
  `option-tuned-4c8515`) is the configuration below; the low-kick holder
  (`option-tuned-d261e2`) is the same with `"low-kick/front"` among its skills. The call
  answers with where to read them (`GET /lapses/<fighter>`), and `GET /lapses` is `[]` once
  they are played. A change is set beside the bouts before it pair by pair, the same gaps and
  sides, as the table of readings is. A count of knockouts over 22 bouts moves by 2 or 3 for
  any change at all.

  ```json
  {"body":"man","physique":{},"attributes":{},"loadout":["empty","empty"],"skills":["back-step/back-step","brace/brace","cover-guard/cover-guard","flatten/flatten","front-sit-back/front-sit-back","kick/front","land/land","local-navigation/local-navigation","lowered/lowered","move/move","regain/regain","roll-back/roll-back","roll/roll","sit-back/sit-back","staged-down/staged-down","staged-roll/staged-roll","stance-walk/quick-start","stance-walk/staggered","stance/stance","straight-punch/moving","support-fold/support-fold","visibility-navigation/visibility-navigation","walk-run/walk-run"],"mind":"option-tuned"}
  ```
- **Next, the first of the four: the Skeleton's bouts in the brings' fit.** Two calls, each
  playing only the bouts the fight record lacks: `POST /measures { "by", "entrants":
  ["option-tuned/man/empty,empty"], "fits": ["brings"] }` (the Arena's Warrior's mirror, 144
  bouts, a few of them in this laptop's record), then the same with `"entrants":
  ["option-tuned/man/empty,empty+low-kick/front", "option-standard/skeleton/empty,empty"]` (288
  bouts, 22 in the record, about 80 minutes at 8 lanes). The low-kick holder's mirror is in the
  record whole. A fit reads every matchup the record keeps of the entrants' Minds
  (`matchupsIn`, `research/minds/record.mjs`), so the second call's reads all three. Each log
  (`.tmp/measures/`) ends with the new fit's held-out readings beside those of the asset in
  place, matchup by matchup. The second call again with `"write": true`
  plays nothing and writes `assets/minds/brings.json`. That is a change to what a Mind reads:
  the inventory, the fingerprint, and both Warriors' bouts read again; it is kept only if they
  fight no worse against the man and better against the Skeleton. The brings in place were
  fitted on three of the man's mirrors and 43,142 forks this laptop's record does not hold, so
  a fit written here knows the man from fewer bouts: its mirror is the reading to watch, or it
  is run on the machine whose record holds those mirrors. Begun twice on 2026-12-08 and stopped
  part way, the second time on the owner's word; no fit was read and nothing was written.
- **The low kick's task** (`man-low-kick-front-mxbbtuct`, this laptop's hub) is at "measure":
  the code has moved since the hub last measured it (`ea3a443e9`). `GET
  /tasks/<id>?wait=100` has the hub measure it, about an hour, and its instruction says each
  step after. Changes to the kick itself go through it. A new brings table moves the code it
  measures, so it is measured after that table is decided, not before.
- **Footwork** has its findings under [found wanting](#found-wanting) and no change yet. The
  ledger reads its lines in every bout (falls with nothing touching, backward seconds, changes
  of pick, and since 2026-12-08 the stubs); a plain walk and a turn have had a looker ([the
  walk's baseline](#the-walks-baseline)).
- **On this laptop** the low kick's looks are uncommitted under
  `research/looks/man/low-kick-front/` (two changed and 21 new, the hub's looks and probes of
  its task), and so is the last line of `hub/log.jsonl`, the hub's own. `npm run
  pull:merge` refuses a tree with them, so main was merged by hand on 2026-12-08
  (`3967a1c7b`). The helper scripts and saved readings of this work are in `.tmp/footwork/`,
  which `npm run clean` deletes after a day: nothing above needs them.

## The owner's words

Of the low kick, on 2026-12-05: "i would like to be able to do a low kick skill, we have some
already i think. but i want it to work well enough for the empty-handed warrior to defeat the
empty-handed skeleton within 60s 75% of the time. is that something that we can do using the
skills development workflow of the hub?"; and, told what the hub lacked for it, "go. but i want to
do this in a simple and general way, without any ad-hoc hacks". From the plans before it: "the
skeleton falls easily, and the warrior is really bad at attacking it when its down -- so getting
this matchup to end within 60s can be a way of measuring low attack progress"; "But I don't want
it to only work against the skeleton, it should also work against another warrior" (2026-12-02);
"i want the low kick to be good enough to be useful, if no low attack is better than having a low
attack, then the low attack needs more work" (2026-12-01).

On 2026-12-07: "Re the hip turn, after the face punch the next work item will be locomotion. So
please note and locomotion deficiencies that you stumble across (or any other locomotion related
ideas that mind be useful)."

On 2026-12-07, taking it up: "when i observe two warriors fighting, or even more so when it's
warrior vs skeleton, the foot placement is just terrible. sometimes the fighters will randomly
stub into the ground and fall, other times their placement is very awkward like walking
backwards, etc. in man vs skeleton, the skeleton falls easily but the man is unable to attack it
while it's down, instead of just walks around in a very strange way for a long time and typically
never attemps to attack a downed opponent (even when it has the low kick equipped). even when just
walking, the body posture looks very strange, not at all like how a human walks, it kinda looks
like it's about to topple forward sometimes. fighters always look like they're about to fall, and
they frequently do (even without anything touching them). also, attacking can sometimes require
the moving the hips or stepping in, and running might require a certain arm motion to work
better, but the legs and arms are independent -- it would be nice if there was a way to give a
hint from one to the other to make them more coordinated."; "i want to work on the locomotion --
perhaps with some kind of unified step/footwork layer and hits from legs to rest of body and vice
versa -- all within the hub skills development workflow (which might need to be expanded, and
also we can use man vs man or vs skeleton)."; "i think the low kick is not just ineffective
because of bad locomotion, but also i see very many ooportunities where it could be used but
instead the fighter just kinda hovers -- perhaps it's trying to aim at some paticular point
instead actually just trying to do damage to whatever happens to be within hitting opportunity."

On 2026-12-07, of how: "i've outline a lot of different problems, some of them re foot placement
or travel competance, others re the low attack. i brought up the man vs skeleton only because the
issues are particularly visible there because the skeleton falls easily (yet is rarely attacked
when down), i'm most interested in improving the empty-handed man. i think a good concrete
measure is man vs skeleton and man vs man (all empty handed), but it's quite all-encompassing and
there are a lot of intertwined effects. what is a good systematic way of developing this?"; and,
of folding the low kick's plan into this one, "go ahead".

On 2026-12-07, of a walk that looks right against one that wins: "if the walk looks right but
wins slightly less, then yes, that is acceptable. it's difficult to compare looking natural vs
working well, overall i care more about how well it fights, but if it looks significatly better
for a small win advantage, then i'd prefer the more natural walk."

## The goal and its measures

The empty-handed Warrior fights better and moves like a person, in whole bouts against the Warrior
as it stands and against the empty-handed Skeleton. Whole bouts are the final word. They are too
broad and too slow to steer each change by, so each change is steered by the ledger and the tiers
below, and judged by the bouts.

- **How well it fights.** The Warrior against itself wins half its bouts whatever it does, so a
  change is read as the Warrior with it against the Warrior without it in one bout (the hub's
  mirror). Against the Skeleton it is read by its wins and how soon they come.
- **How it looks.** Most of what the owner sees is a look, and a win rate does not read it. Each
  line of the ledger that counts one (falls with nothing touching, stubs, seconds walked
  backwards, seconds a foe lies before the first blow at it) is a measure in itself, lower
  better, its starting value written here once step 1 has read it. With them, the verdict of a
  fresh agent on strips of a plain walk and of a bout: every look is an agent's, none the
  owner's.
- **The trade between the two**, the owner's (above): how well it fights counts for more, and a
  walk that looks much better is kept at a small cost in wins. So a change that reads better on
  the lines of look and not worse in its mirror (not under a half by more than twice its error,
  the trial's own rule) is kept. One that reads a loss in fights past its error beside a gain in
  looks, or the other way, stays pickable beside what it would replace and is reported with both
  readings: what "small" and "much" come to is not a number yet.
- **The low kick's bar**: the Warrior holding the low kick (`low-kick/front`, the front kick with
  its window at a lying trunk) knocks out the empty-handed Skeleton (`option-standard-57d140`,
  its character under its body's own Mind) within 60 s in at least 75% of their bouts. A bout
  drains every life from its first minute, so those wins are knockouts. The hub holds it as data
  on the task `man-low-kick-front-mxbbtuct` (`Bar`, `src/app/hub-record.ts`), on this machine's
  hub, its panel five Warriors and the Skeleton; the task's changes are judged there.
- **Where it starts.** In the hub's bouts no Warrior knocked the Skeleton out within 60 s: 0 of
  66 against the three it played, every bout ending drained after about 116 s, the Skeleton
  winning 25, the Warriors 38. On the scorecard's `warrior-skeleton` (216 bouts, 2026-12-01 and
  02) the Warrior knocked it out within 60 s in 3.2 to 5.6%, holding the low kick at a lying foe
  only 11.6%; the Skeleton falls 4.82 times a bout and lies 51.0 s of it.
- **Where the low kick's task stands**: its cell 5/6 passed, 0 down, value 0.187 (`34f7eb6ed`);
  in fights holding it 0.0019 ± 0.001 ahead of not, against the Skeleton 0.0025 ± 0.001 at 322
  states. Its look's verdict at `30be887f5845` is no (the straddle, the split stance, the fold
  after the kick: the first two are explained below), so its trial waits on a look that passes.
  The hub last measured it at `ea3a443e9`; the code has moved since and the task waits to be
  measured again ([where it stands](#where-it-stands-for-whoever-takes-it-up)).

## The first reading

The Arena's own Warrior (its character's skills under `option-tuned`, `option-tuned-4c8515` in the
hub's lapses) against the Skeleton (`option-standard-57d140`) and against itself, 22 bouts each
(11 gaps from 3 to 5 m, both sides), on the game at `904c313a5`, 2026-12-07. Each number is a
bout's mean with its error. `GET /lapses/option-tuned-4c8515` on this machine's hub has every bout
with its link.

| The ledger's line | Against the Skeleton | Against itself |
| --- | --- | --- |
| Won; knocked out; won within 60 s | 21; 6; 4 of 22 | 11; 9; 9 of 22 |
| A bout lasts, s | 74.1 ± 5.4 | 30.0 ± 4.0 |
| The foe lies, s a bout | 47.7 ± 6.1 | 4.4 ± 2.7 |
| The foe lies before the first blow at it, s a bout | 31.0 ± 5.4 | 3.8 ± 2.5 |
| Spells the foe lay that a blow wounded it in | 17 of 48 | 1 of 5 |
| The Warrior's falls a bout; those with nothing touching | 0.41 ± 0.13; 0.18 ± 0.08 | 0.23 ± 0.11; 0.09 ± 0.06 |
| Seconds travelled forward; sideways; backward | 19.0; 5.6; 5.7 ± 0.9 | 6.7; 3.0; 1.8 ± 0.3 |
| Backward with the foe behind, s a bout | 0.01 ± 0.01 | 0.02 ± 0.02 |
| Changes of what its Mind runs, a second | 4.1 ± 0.3 | 6.7 ± 0.3 |

What it says, each read by a fresh agent on strips where it is a look:

- **The foe lying unhit is the largest line by far.** The Skeleton first falls at 6.4 s (the
  median; by 20 s in 19 of 21 bouts) and then lies for two thirds of the bout, 31 s of it before
  any blow. The bar's bouts within 60 s are 4 of 22, where 75% is asked. A looker on three
  spells: the downed body really is down, and the Warrior "approaches, then stands close without
  striking", parked 1.45 to 1.65 m off centre to centre with its guard up, its Mind saying
  "hold" in 34 of 48 panels and a walk to a kick's window in 11; in one bout it held 1.6 m off
  for 90 s. No panel's pick was a kick. What its Mind weighed there is under
  [the low attack](#the-low-attack).
- **The backward seconds are the same thing.** 73 of the Warrior's 75 backward stretches against
  the Skeleton began while the Skeleton lay, 41 of them holding, 18 in a back step. A looker on
  two of the longest: the Warrior faces the foe lying and backs off at about 0.4 m/s for a metre
  or more, "a flat-footed backward shuffle or slide, not strides", then walks in again; "it
  gives up 1–1.4 m for nothing, then re-closes". None had the foe behind: the owner's "even when
  the opponent is behind" was in none of these bouts' seconds, so that case is not found yet.
- **Falls with nothing touching are real and rare here**: 4 against the Skeleton and 2 against
  itself in 22 bouts each. A looker on two: walking in from 2.5 and 4.8 m with nothing near,
  the body goes back and forth between head behind the feet and a forward tip, sinks "into a
  deep squat, feet nearly on one spot", drifts back while its Mind says "run to", and goes
  down; "a slow sink and tip, not a visible stub", and "more as rocking and sinking than as
  toppling forward". Its Mind's pick changed 10 to 18 times in the two seconds before each of
  the six. Two more the first count held were a body on the ground reading as up for half a
  second; the count now takes a body down again within 1.5 s as lying on (`UP`).
- **The Mind changes what it runs 4 to 7 times a second**, a walk by another gait or to another
  window, a hold, a back step. It searches ten times a second (`rethink` 0.1). What a change
  of gait in the middle of a step does to the feet is not read.
- Read since in [the walk's baseline](#the-walks-baseline): a plain walk's carriage and the
  stubs (the strips were too small to tell a toe from a heel; they are now drawn closer).

### Read again after each change

The same 44 bouts on the game after a change, each line the change's bout less the bout before it
with the error of that difference over the 22 pairs; a count is before to after.

| Change | Backward, s | The foe lies unhit, s | Falls with nothing touching | Knocked out; won within 60 s |
| --- | --- | --- | --- | --- |
| A hold leaves its focus out of the fallen bodies it keeps clear of (`33b83bf41`), against the Skeleton | -4.5 ± 1.0 (5.7 to 1.2) | -5.6 ± 6.4 (31.0 to 25.4) | +0.14 ± 0.10 (4 to 7 falls) | 6 to 9; 4 to 9 of 22 |
| The same, against itself | -0.2 ± 0.2 | 0.0 ± 0.2 | +0.05 ± 0.05 | 18 to 20 of 22 bouts; a bout -2.5 ± 1.2 s |
| Every body's Mind keeps its target a while and reads no measured switch costs (`37bf04a0e`), against the Skeleton | -0.1 ± 0.3 | -1.5 ± 7.1 | 0.00 ± 0.20 (7 to 7) | 9 to 10; 9 to 9 of 22; changes of pick -0.9 ± 0.4 a second (4.1 to 3.2) |
| The same, against itself | +0.7 ± 0.4 | -0.6 ± 3.6 | 0.00 ± 0.11 | 20 of 22 before and after; a bout +5.5 ± 4.1 s; changes of pick -1.3 ± 0.4 a second (6.6 to 5.3) |
| The same, the Warrior holding the low kick against the Skeleton | 0.0 ± 0.4 | -2.9 ± 5.2 | -0.27 ± 0.15 (10 to 4) | 3 to 5; 2 to 5 of 22; a bout -10.3 ± 5.8 s; changes of pick -0.7 ± 0.3 a second |

- **The hold's change** took the backing off a foe lying out (3.4 stretches a bout to 0.3). The
  rest is inside its error at 22 bouts: more knockouts and more wins within 60 s, and three more
  falls with nothing touching, two of them the Warrior's own kick at 0.3 and 0.7 m (a kick is
  thrown where before he had walked off; the stagger after a kick is below). The foe still lies
  25 s unhit: what is left is the Mind's price of holding against a walk to the kick.

### What a blow at the Skeleton takes

Read on the game at `33b83bf41` with two lines added to the lapses (`4c9a94558`): the blows that
wounded a body standing and lying, and the strikes begun at each. 22 bouts against the Skeleton,
a bout's mean; a share is of the Skeleton's full life.

| The Warrior | Knocked out; within 60 s | Its falls | Strikes begun at the Skeleton standing; they took | Strikes begun at it lying; they took |
| --- | --- | --- | --- | --- |
| The Arena's (it holds the front kick, `kick/front`) | 9; 9 of 22 | 0.50 ± 0.16 | 14.3 ± 1.2; 0.62 ± 0.06 | 1.4 ± 0.3; 0.014 ± 0.006 |
| The same holding the low kick too (`low-kick/front`) | 3; 2 of 22 | 0.91 ± 0.16 | 12.3 ± 1.4; 0.49 ± 0.06 | 2.1 ± 0.4; 0.061 ± 0.029 |

- **The Skeleton's life is taken while it stands**, by the straight punch on its ribcage
  (`upperTrunk`): 0.62 of its life a bout from 14 punches begun, and 0.014 from the 1.4 kicks
  begun in the 41 s it lies. All 15 blows a bout that wound it lying take 0.025 between them:
  they are the Warrior's shins and feet against its arms and legs as he stands over it.
- **Holding the low kick, the Warrior fights the Skeleton worse**: 3 knockouts against 9, 2
  bouts won within 60 s against 9, and nearly twice the falls. A low kick begun at it lying takes
  0.029 of its life, and one is begun every 23 s it lies.
- **A low kick that drives into the ribcage takes half its life.** One did in six bouts read
  blow by blow (a strip's facts over the whole bout): 169 J at 9.8 m/s, 0.56 of its life. The
  ribcage loses about a three-hundredth of its life a joule (0.56 at 169 J, 0.107 at 32 J, 0.025
  at 7.4 J) and the lower trunk half that (0.11 at 75 J), so two driven kicks end it and the
  bar is within the kick's energy.
- **Most kicks begun at it never drive.** In those six bouts 28 kicks were begun at the Skeleton
  lying. 16 met nothing. Of the 12 that touched it, 9 were the foot on a shank, an arm or a
  thigh at under 12 J, ten or more touches in a row (the foot against it, not swung); 3 met
  something at 30 J or more: the ribcage (169 J), the lower trunk (75 J) and a shank (119 J,
  0.08 of its life).
- **The Skeleton lying is not lying still.** It lies for 41 to 48 s a bout because its ways up
  fail (`staged-roll`, `front-sit-back` and `flatten` in turn, one bout "flatten" for 70 s), and
  as it tries it sits up and rolls against the Warrior's shins. Seen in two kicks drawn panel by
  panel (looked at by the worker, not a fresh agent): the kick that only touched was begun with
  the Skeleton's legs and arms already across his feet, and the one that drove met its ribcage
  as it sat up against his legs and threw it half a metre. The low kick's drill lays a foe on
  its back and leaves it still (`LYING`, `src/evaluation/strike/cases.ts`).
- **No other Mind of the game's knocks it out more**: the Warrior's skills under
  `option-tuned-best-1`, `option-tuned-runs-20`, `option-original` and `option-aggressive`
  knocked it out in 8, 7, 5 and 5 of 22 bouts and won within 60 s in 8, 5, 4 and 5, the Skeleton
  lying 39 to 52 s a bout under each. `option-original` wounded it lying in 35 of 50 spells and
  knocked it out least. So more runs or another chooser is not what is missing.

- **Half the kicks begun are let go before they commit.** How each strike ended, from the skills'
  own record (the lapses' `ends`, `bdd61c5fb`), 22 bouts each:

  | Begun at the Skeleton lying | Ended | Cancelled before committing | Committed | Took over a twentieth of its life | Life taken in all |
  | --- | --- | --- | --- | --- | --- |
  | The Arena's Warrior: the front kick | 26 | 13 | 12 | 2 | 0.30 |
  | Holding the low kick too: the front kick | 26 | 12 | 14 | 5 | 0.53 |
  | Holding the low kick too: the low kick | 14 | 10 | 3 | 2 | 0.74 |

  Of 309 punches begun at it standing 301 completed. A kick stands on one foot, so it gathers
  its feet and shifts its weight for up to two seconds before it commits, and its Mind decides
  again ten times a second through that; a punch commits at once. The cancelled kicks come in
  runs, the next begun a quarter of a second to a second after the last was let go, the same
  kick or the other foot's or the other kick.
- **A kick's price falls as it winds up, and a hold is then worth more.** Read off what the Mind
  weighed each 0.07 s across two low kicks let go: begun, the kick was priced to take 0.084 of a
  life (worth 1.37 against a hold's 0.73); a tenth of a second on, 0.038 (0.72 against 0.76), and
  the hold was taken; begun again at 0.074, it read 0.043, 0.025, 0.031 and 0.014 over the next
  0.4 s and was let go again. Standing just outside the window, the walk into it was priced to
  take 0.26 to 0.33 of a life, four times the kick it walks to. The price an offer shows is the
  Option's own model with the measured brings over it (`measuredBrings`,
  `src/minds/option/predictions/brings.ts`): the life a second its trees read off the state and
  the Option's line (its seconds, what it deals and takes, where it ends), times the seconds the
  Option has left. A blow lands at the end of its motion, so a strike under way has all of its
  payoff ahead and fewer seconds to count it over, and to the trees its line with fewer seconds
  is a shorter Option's. Letting a strike go is charged nothing (`assets/minds/switch-costs.json`:
  measured on the man's mirror, each kind 0).
- **Tried and reverted** (`2299242af`, reverted `503762f15`): a strike under way priced by its own
  model from the start it was asked at, not from the body as its wind-up had moved it. The same
  two kicks fell in price as before, as many kicks were cancelled (17 of 41, 34 of 51), and the
  Arena's Warrior knocked the Skeleton out less (-0.27 ± 0.10 of its bouts over the 22 pairs).
  So the fall is not in the strike's own model.
- **It is the measured brings that let the kicks go.** Each offer's own price read beside the
  measured one over the same two kicks: the low kick's own model held, 0.112 of a life begun and
  0.100 half a second in, while the brings over it (`measuredBrings`) cut it to 0.084, then
  0.036, 0.027 and 0.017. The same brings price a walk to the kick's window at 0.26 to 0.33 of a
  life and a hold at 0.25 to 0.29, where their own models deal nothing. Their fit
  (`research/minds/brings-fit.mjs`) gives an Option all the life its side dealt while it ran,
  whatever dealt it, and was fitted on three of the man's mirrors: there a walk or a hold runs
  beside punches thrown on the way and a man lies under 4 s a bout. Beside a Skeleton lying for
  45 s no punch reaches, and what the brings say of it comes from none of its bouts.
- **Where the Skeleton's lying seconds go** (the lapses' `beside`, `77d6deee6`), the Warrior
  holding the low kick, 22 bouts: of 48 s a bout it lies, the Warrior holds for 19.5 s, back
  steps for 13.8 s, walks for 7.2 s, is down itself for 5.5 s and strikes for 1.9 s. The back
  step is the sway out of a punch's way, thrown one after another on the spot: its own model
  takes nothing and deals nothing, and beside what a hold is priced to take it is the cheapest
  way to pass a second and a half.
- **Which measured reading each comes from** (`option-tuned-without-<reading>`, `0581ec3ec`: the
  tuned Mind with one reading left out, each a preset the Arena picks). The Warrior holding the
  low kick against the Skeleton, the same 22 bouts each, and against the Arena's Warrior:

  | The low-kick holder's Mind | Knocked out; within 60 s | Its bout less the tuned Mind's: knocked out | A bout, s | Low kicks at it lying: committed of ended | Life a bout from it lying | Against the Arena's Warrior, won to lost |
  | --- | --- | --- | --- | --- | --- | --- |
  | Tuned | 3; 2 | | | 2 of 21 | 0.035 | |
  | Without brings | 3; 3 | 0.00 ± 0.11 | -4.2 ± 6.6 | 39 of 45 | 0.300 | 6 to 16 |
  | Without switches | 10; 9 | +0.32 ± 0.12 | -19.8 ± 5.3 | 4 of 14 | 0.057 | 14 to 7 |
  | Without falls | 9; 7 | +0.27 ± 0.12 | -9.5 ± 5.2 | 5 of 21 | 0.049 | 9 to 13 |
  | Without prior, goes, ground, walks | 4; 5; 5; 1 knocked out | | | 2 of 32, 4 of 31, 5 of 17, 2 of 32 | 0.049, 0.034, 0.058, 0.010 | |
  | "Tuned, before measurement" | 5; 5 | +0.09 ± 0.11 | -10.1 ± 6.0 | 25 of 33 | 0.227 | 6 to 16 |
  | The same, the back step not among its skills | 10; 9 | +0.32 ± 0.14 | -21.1 ± 6.5 | 50 of 73 | 0.396 | not read |

  "Without switches" was a preset when this was read; since `37bf04a0e` it is the tuned Mind
  itself, and the Mind as it was is `option-tuned-with-switches`.
  Without the brings the kicks are seen through and take nine times the life from it lying,
  but it takes less from it standing (0.35 of a life a bout against 0.59), falls more (1.1 a
  bout against 0.7) and loses to the Arena's Warrior: the brings are worth having against the
  man and wrong beside the Skeleton lying. Without measured switch costs it knocks the Skeleton
  out more and beats the Arena's Warrior. The four that moved nothing are the placebo: a
  change of Mind alone does not bring it.
- **The measured switch costs are all nothing, and the Mind fights better without them.**
  `assets/minds/switch-costs.json` charges each kind 0, measured on an older Mind's mirror
  (`option-lean`, 2588 states); with it a running Option of a measured kind is not kept
  (`keptTarget`), so nothing holds a choice from one decision to the next. Without it a choice
  aimed at a target is kept a while (`Deciding.keep`). The Arena's own Warrior without it, 22
  bouts each: against itself as tuned, won 15 and lost 7, and over 110 bouts at 55 gaps won 62
  and lost 48 (0.56 ± 0.05 of them: no worse, and not shown better); against the Skeleton, 9 knocked out as
  before (0.00 ± 0.13), falls with nothing touching -0.23 ± 0.15 a bout, 0.95 ± 0.36 fewer picks
  a second. So every body's Mind now leaves them out (`37bf04a0e`; the Mind as it was is
  `option-tuned-with-switches`). **The low-kick holder's 10 knockouts did not hold**: they were
  against a Skeleton whose Mind still read the switch costs, and with both Minds changed it
  knocks the Skeleton out 5 times of 22 (3 before, +0.09 ± 0.13). What held in every reading is
  the picks, about one fewer a second, and no fight lost for it. A count of knockouts over 22
  bouts moves by 2 to 3 for any change at all, the foe's Mind included: the seven presets'
  counts ran from 1 to 10.
- **Tried and dropped: the brings with an Option that throws no blow dealing nothing** (a walk,
  a hold, a back step corrected only in what it takes; never committed). The holds beside the
  Skeleton lying went (19.5 s a bout to 0.6 s) and the kicks were seen through (22 of 37 low
  kicks committed, 55 of 73 front kicks by the Arena's Warrior), but the Warrior fell 1.1 to 1.2
  times a bout (0.3 to 0.6), took less from the Skeleton standing (0.41 to 0.44 of a life a
  bout against 0.6), back stepped as long, and knocked it out 1 and 3 times of 22 (5 and 10);
  against the Arena's Warrior, 10 to 12 and 11 to 11. What the brings credit a walk with is what
  walks the Warrior into a standing foe.
- **A kick seen through at the Skeleton lying is a fall one time in six.** Of the Arena's
  Warrior's 55 committed front kicks in those bouts, 9 ended with it down within 2 s
  ("interrupted: body is down"); without the brings, 8 of the low-kick holder's 65. The back
  step beside it lying is 7 more falls of 24, the Skeleton rolling into the sway. So the kicks
  the brings let go were not free: more of them as they are is more falls.
- **Every knockout is of the Skeleton standing, and it stands a third of the bout.** From the
  bouts read on `37bf04a0e` (22 each): the Arena's Warrior takes 0.027 of its life each second
  it stands (0.58 a bout over 21 s) and 0.0003 each second it lies (0.013 over 46 s); holding
  the low kick, 0.023 and 0.0015 (0.59 over 26 s, 0.07 over 47 s). All 10 and all 5 knockouts
  came with it on its feet. At the standing rate its whole life is 37 to 44 s on its feet. Its
  29 lying spells against the Arena's Warrior: 24 ended with it up, after 15 s at the median and
  71 to 99 s in six of them; 5 lasted to the bout's end (median 74 s). Of its 29 falls 22 were
  with something touching it, most as it held or punched.

What follows from it for the bar: the Skeleton is down by 6 s and stays down for most of the
minute, so the bar is met only by what the Warrior does to it lying, and that is two things
multiplied, each far short: how often a kick is begun (one every 23 to 30 s) and what a kick
begun takes (0.01 to 0.03, where one driven into the ribcage takes 0.56). What a kick begun
takes is first a matter of whether it is seen through: more than half are let go in their
wind-up. What is not tried yet, in the order the readings point:

1. the Skeleton's own bouts in the brings' fit (step 5), so that a walk and a hold beside it
   lying are priced at what they bring there, which is nothing, and a kick at what it brings.
   The fit reads every matchup the fight record keeps of its Minds, and this laptop's record
   holds none of the three mirrors the brings in place were fitted on: fitted here they would
   lose the man. It is run where that record is, or after those mirrors are played again here,
   by the hub's measuring route ([where it stands](#where-it-stands-for-whoever-takes-it-up)
   has the calls and what the record holds);
2. the low kick's drill with a Skeleton that tries to rise, since the one lying still is not
   what a fight gives it;
3. the back step beside a foe lying: priced right by its own model, it is still 14 s a bout of
   nothing;
4. the Skeleton's rising. A body down for 46 s of a bout is a fault of its own, and on its feet
   it loses life twenty to ninety times as fast as lying: were it up within a few seconds of each
   fall it would stand some 50 s of the minute, more than the 37 to 44 s its life lasts there.
   That would meet the bar by the punch, the low kick doing no more than now, so the owner's bar
   then says little of the low attack; said here so it is not met unseen.

## What the owner sees, and what is known of each

Each row is one of the owner's observations. The findings behind a row are under
[Found wanting](#found-wanting).

| What the owner sees | What may cause it | The ledger's line that reads it | How far it is known |
| --- | --- | --- | --- |
| A foot stubs into the ground and the fighter falls | A swing clears the ground by 5 cm; a foot stepping back lands toes first | Stubs a minute; falls within a second of one | Counted and seen ([the walk's baseline](#the-walks-baseline)): a swing foot dragged along the floor, 0.8 to 1.3 a bout; 3 of 18 falls within a second of one |
| Walking backwards at random, "discombobulated" | The walk goes the way asked at once while the heading turns 1 rad/s; a new pick every 0.2 s; a walk to a strike faces the foe | Seconds walked backwards, each with its details | Counted: all but two stretches are the Warrior backing off a foe lying (the first reading); the foe behind not found |
| A downed foe is not attacked; the Warrior walks round it strangely | The walk to a lying body wanders and ends wide; the low kick is priced at one point | Seconds from a foe going down to the first blow at it; seconds in reach with no blow begun | Counted and seen: 31 s a bout, the Warrior parked 1.5 m off holding (the first reading) |
| Walking, the body looks about to topple forward | Not known. The pelvis held upright with no hip hinge is one guess | The trunk's pitch and the head's lead over the feet while walking; a fresh looker on a plain walk | Not explained |
| Fighters fall with nothing touching them | The Mind's pick changing many times a second under a walk is one guess | Falls with nothing touching; the picks changed before each | Counted: 0.18 a bout against the Skeleton, 0.09 against itself; no cause shown |
| Legs and arms are independent: no hip turn or step into a blow, no arm motion in a run | Only the action holding the stance writes the legs' goal; a heading asked beside a walk is dropped | None: a missing ability, read by the blows thrown walking and by the look | Read in code |
| The low kick hovers where it could hit | It is priced at one point and a window about it, the spot picked again every 0.2 s | Seconds in reach with no blow begun; picks changed a second | Read in code; 4 to 7 picks a second counted |

The toppling look and the falls with nothing touching have no cause yet, and the arm motion of a
run has no finding at all.

## The way, as proposed

Each step lands on main and can be picked in the game before it is judged.

1. **A ledger of where the bouts are lost**, per side, each line with its error. Its lines, and
   how each is read:
   - *Falls with nothing touching*: a body going down with no blow on it in the second before.
   - *Stubs*: a swinging foot touching the ground before its landing (`watchTouches`,
     `src/combat/touches.ts`, reads every touch of a segment on the ground; listening changes no
     bout).
   - *Seconds walked backwards*: the body's travel against its legs' heading; each with the way
     walked, the face asked, the heading's lag behind it, the foe's bearing and whether the pick
     changed.
   - *Seconds from a foe going down to the first blow at it.*
   - *Seconds in reach with no blow begun*: at each decision, whether any segment of the foe is
     within the reach a strike the body holds is recorded with, from where it stands. Geometry
     alone: no throw is played to find out.
   - *Picks changed a second.*

   Where each can be read from (read in code, 2026-12-07):
   - The saved bouts (`strike-bouts.mjs --save`) keep each side's attempts with the wounds they
     dealt, its downs, and its decisions with where each body's centre stood at each. That is
     enough for the seconds to a first blow, the picks, and travel at each decision (0.2 s).
   - They keep no heading, no foot's touch, and no touch that is not a wound of an attempt. A
     fall with no wound before it may still have been bumped, so the falls with nothing touching
     are read from a bout as it plays, which holds every blow (`Duel.blows`) and can be listened
     to. The stubs, the backwards seconds and the reach are read there too.
   - A bout the hub played plays again from its link (`boutSearch`, `src/app/hub-record.ts`;
     `hub/play.mjs`). So the first reading plays no new matchup: it plays the hub's own bouts
     again with listeners, and each event it counts names its bout's link and its time. A fresh
     agent, given strips of the bout about that time and the owner's words for the thing, says
     whether it is the thing: the work is unattended (the owner, 2026-12-07: "re looking at
     any recordings, it will be an agent, this will be developed unattended"). A line its
     looker does not recognise is defined again before anything is steered by it.
   - A stub needs "swinging" and "its landing" from whatever is placing the foot, and there are
     six placers (below). Its first definition asks none of them: a foot meeting the ground
     while it moves along it faster than a planted foot does, the speed to be set from the
     events a looker confirms.

   **Built** (2026-12-07): in code the ledger is a bout's *lapses* (`hub/lapses.mjs`; "ledger"
   is already the skills' record of their actions). Every bout the hub plays keeps each side's:
   each fall, with whether a touch of the other body came in the second before, what its Mind
   was running and how far apart the two were; each spell it lay, with how long until the first
   blow that wounded it lying; the seconds it travelled forward, sideways and backward against
   the way its pelvis faced, those backward with its foe behind it, each stretch of 0.75 s or
   more going backward, and how many times what its Mind ran changed, in all and in the two
   seconds before each fall. `POST /lapses` plays a fighter's bouts for them without rating it,
   the Arena's own Warrior included, which is no fighter of the record; `GET
   /lapses/<fighter>` reads them together with their errors, each bout with its link.
   `POST /strips` draws a bout from the side about a moment, for the agent asked whether an
   event is the thing the owner sees (`hub/strip.mjs`), its facts saying what each Mind weighed
   at each panel (its offers) and each blow that wounded since the panel before (what met what,
   whether the struck body was down, what the striker's Mind ran, its energy). The lapses also
   keep the blows that wounded each body standing and lying with the life they took, and the
   strikes each began at its foe standing and lying with the life the blows took that landed
   while one ran; how each strike it ended went (cancelled before it committed, completed,
   interrupted) with the life the foe lost while it ran; and the seconds its foe lay, by what it
   did then (a hold, a back step, a walk, a strike, down itself). `POST /lapses` with `starts`
   plays at that many gaps from both sides, for a reading the league's 22 bouts are too few
   for. A Mind's part is read by leaving it out: `option-tuned-without-<reading>` and the
   presets that change one number, each played the same bouts. The stubs since ([the walk's
   baseline](#the-walks-baseline)): a foot that slid 0.25 m along the ground while it bore.
   What each costs in a bout is read off the record, so the largest is worked first.
2. **The ledger read on every change, whatever it is for.** The effects are intertwined, so no
   change is judged on its own line alone: each reports every line beside its baseline's, as the
   fingerprint and the inventory name every case a change moves. A footwork change that cuts
   stubs and costs blows shows both.
3. **A change is a skill variation the game can pick, and meets its baseline in one bout.** A side
   running it fights a side running the code before it, the Skeleton held on its own code. A
   change to what every body shares is read with the opponent kept on the old variation, so the
   subject's gain is not the opponent's. The owner asked (2026-12-07): "how to compare this to
   the existing configuration? do we add a new fighting gait or some sort that unifies the
   others?" Two kinds of change, both variations:
   - *A walk the Mind chooses among is a gait*, a variation beside the Warrior's three
     (`stance-walk/quick-start`, `stance-walk/staggered`, `walk-run/walk-run`; one walk Option
     a gait). It is read held against not held, as a strike is, and alone against the three.
   - *How a skill places a foot is below the gaits*: a gait's steps, the back step, a kick's
     gather, the settling and the turn on the spot. The Mind chooses none of it. Each skill that
     places a foot its own way gets a variation that asks the one stepper, beside the variation
     it has, one skill at a time, so each is compared alone.

   The unifying is the second kind: once every skill asks the stepper, a gait is a setting over
   it (pace, width, facing, when to turn first). No one gait replaces the three at once: it would
   change too much to tell what did what. The walk times are fitted a gait
   (`assets/minds/walk-times.json`: quick start, run, staggered), so a new gait is priced by its
   own reckoning until fitted, and read again once it is (step 5).
4. **Tiers by event**, a cell that makes each line's event at will (a goal swung behind a
   walker; a foe lying within a step) and the fight moments it is made in, played by themselves:
   [the cheaper proxy's plan](2026-12-06-a-cheaper-proxy-for-fights.md) holds that work ("Moments
   keyed on an event"), and whether each tier foretells the bouts (`foretold`); a tier that does
   not is dropped.
5. **The Mind's prices read again after a large change.** Its walk times, what a strike brings and
   its pressure are fitted to the walk as it is (`assets/minds/`). A better walk under prices of
   the old one can read worse, so a change that moves the ledger much is read under the prices as
   they stand and again after they are fitted to it. The Skeleton's own bouts are not yet in
   those fits (below).
6. **The work itself, in the ledger's order.** Two tracks that can go on apart:
   - *Footwork*: turning and the backwards walk, the stubs, the carriage of the trunk, then the
     one stepper and the hints between the legs and the rest.
   - *The low attack*: a strike priced at whatever part of the foe it reaches now, and the
     Skeleton priced from its own bouts. Both are the Mind's, and need no change to footwork.

   They meet at the walk to a lying body. The Skeleton is down by 6 s in most bouts (the first
   reading), so the low kick's bar is decided by what the Warrior does beside it lying. What is named here is what the
   findings suggest today, not what is decided; the ledger says what is worked first, and may
   name something else:
   - one footwork layer: every placing of a foot asks the stance's stepper
     (`src/control/stance/gait.ts`), which chooses between a turn on the spot and a step off
     sideways or back;
   - hints between the legs and the rest: an optional field any live claim may add to the legs'
     goal without holding them, and the walk's phase given to the arms, as the walk's own swing
     is (`Locomotion.arms`);
   - a strike priced at whatever part of the foe it reaches now, not one point and a window
     about it.

## What the hub needs for it

The owner asked for this work "all within the hub skills development workflow (which might need
to be expanded, and also we can use man vs man or vs skeleton)". A skill task is opened on a
body, a variation and a table cell (`hub/skill.mjs`), and reads the variation held against not
held (`entrantOf`, `hub/recipe.mjs`, adds it to the Warrior). Read in the hub's code,
2026-12-07:

- **A new gait fits a task as it opens**, and its mirror and trial read it in whole bouts as they
  read a strike.
- **The cheaper level reads the wrong second for a walk.** A skill's first runs in fights are
  read over the second from its pick (`SPAN`, `research/skills/fight-runs.mjs`), by what its
  side dealt less what it took. A walk is worth what happens where it ends. Its runs have to be
  read to the Option's exit, or at moments keyed on an event (step 4).
- **Done: a variation that replaces another.** A task's fighter, its fight reading's forks and
  its install's entrant hold its variation in place of the Warrior's own of its skill
  (`withVariations`), so `stance/upright` is read in place of `stance/stance` and
  `walk-run/its-way` of `walk-run/walk-run`. A variation that makes no Option of the Mind (a
  stance) is read in fights at every state, its install asks no run that prices its own Option,
  and its look draws its walk cell's trials whole (the skill recipe). To hold a new gait beside
  the three, not in place of them, is not built: no task asks it yet.
- **The ledger read with every measure.** It is the referee's (`REFEREE`), so it is built
  outside any skill's task. Done for whole bouts: each bout of a rating, a mirror, a trial and
  a finish keeps its lapses (`hub/play.mjs`), and its `ran` fact says the holders' and their
  bases' falls, untouched falls, stubs, backward seconds and picks beside who won (`carriage`).
  Left: a measure's forks, which play no whole bout. The hub goes on
  judging a change by its fights (`judge`); the lines are shown with each judgement, so the
  trade between looks and fights is seen and not decided by the hub.
- **Done: a hub started measures no task for starting.** An open task whose code had moved was
  measured as the hub started, about an hour of forks ahead of anything else on its one
  queue, so with the low kick's task open each footwork change cost that hour before the hub
  played a bout. The owner, 2026-12-07: "you must delete anything that wates time for no
  reason -- development velocity is paramount". A task is now measured when someone works it
  (it is read by itself or taken), and one only listed says so (`nextOf`, `asked`).
- **A look of a walk.** A look draws strips of a skill's cell. Whether a table cell shows a
  plain walk, a turn and a walk to a lying body well enough for a looker is to be read. A
  moment of a whole bout is drawn by `POST /strips`.
- **A change left uncommitted in the main tree stops every task's measure** ("not measured:
  ... changed and not committed"): the hub measures committed code from the main tree, so a try
  sitting there for a probe stopped the run fix's measure on 2026-12-08 until it was reverted. A
  change is developed in a worktree of its own and brought to main only to probe or commit. Not
  mended in the hub: a measure in a worktree of its own would read a fight record and banks
  (`.cache/`) of its own.
- **Bouts are played by the hub.** An agent's shell is refused `match`, `measure`, `evaluate`
  and every `research/` script, so the ledger's bouts and each variation's meeting with its
  baseline are runs of the hub's.
- **Done: the hub measures a matchup** (`POST /measures { by, entrants, fits, write }`,
  `hub/server.mjs`): the measuring command on one matchup, on the hub's one queue and within a
  budget of hours, its log under `.tmp/measures/`. It is how a body the Mind has no bouts of
  gets them (step 5).

## How to add to it

One item a finding: what was seen, where (a file and line, a look, a reading with its error), and
what work met it. An item says whether it was measured or only seen. An idea is marked as one and
says what would have to be read before it is built. Anything here that turns out wrong is
corrected or deleted.

## Found wanting

### Footwork and carriage

- **A fighter walks backwards at random, the foe behind it as often as not** (the owner: "it just
  randomly does it sometimes even when the opponent is behind -- it looks quite discombobulated").
  Counted in the first reading: the backward seconds there are the Warrior backing off a foe
  lying, and the foe was behind in none. What follows is read in code and was not what those
  bouts showed: a walk goes the way it is asked at once, in the frame
  of the legs' heading, while the heading turns toward the face asked no faster than the body's
  measured turn (`walking`, `src/skills/locomotion/shared/locomotion.ts`; `turnAt`,
  `stance-envelope.ts`). The Warrior's stance walk turns 1 rad/s up to 0.7 m/s and none faster
  (its walk-run the same, 0.7 rad/s at 1 m/s); the Skeleton's 1 rad/s up to 0.4 m/s
  (`stance-envelope.json`, `walk-run-envelope.json`). So a way that swings behind the body is
  walked backwards for the three seconds a half turn takes, and the Mind picks again every 0.2 s,
  each pick its own way and its own face. A walk to a strike's window also faces the foe, not
  its way (`approachSpot`, `src/skills/intent/action-window.ts`; the ordered mind asks
  `travelFacing`, the Option Mind does not). What the first count reads of each backwards second:
  the way walked, the face asked, the heading's lag behind it, the foe's bearing, and whether
  the pick changed.
- **The stance walk holds the pelvis upright and never hinges the hip.** Its root is aimed upright
  at the heading with no pitch (`aimRoot`, `src/control/stance/stance.ts`); the spine is held at
  whatever posture is given, the reference pose where none is; "A lower stance needs the hip to
  hinge, which the stance does not do" (`stance-tuning.ts`). Whether this is the toppling look
  the owner sees is not read.
- **A swing clears the ground by 5 cm at its middle**, a bump peaking half way
  (`src/control/swing-path.ts`), and a foot stepping back meets the ground toes first short of
  its landing (`stance.ts`). Whether these are the stubs is not read: nothing counts a stub.
- **Six ways to place a foot**: the stance's own steps and catches (`gait.ts`), the locomotion
  wrapper's settling, carriage, turning and footing swings (`locomotion.ts`), the back step's
  swings (`back-step/index.ts`), the run's clip cycle (`cycle-run.ts`), the kick's gather and the
  weapon swing's footing (`kick.ts`, `swing.ts`), and the rise's own (`lowering.ts`).
- **The Skeleton has no walk record of its own**: the defaults scaled to its leg, no actor, its
  run's envelope under its stance's, so it only walks. The gait stances and the back step's
  predictors are measured on the Warrior's body and read by every body.
- **The walk to a lying body wanders and ends wide.** The place beside the body is tried at 16
  bearings and 0.1 m further back a ring (`besideLying`, `action-window.ts`), and whether its feet
  are clear, and how far apart the walk's two lines are, is read from the soles where they stand
  now, mid-stride (0.17 to 0.44 m apart sideways, the body's own stance 0.31). So places from the
  window's middle to 0.8 m back take turns within a second and the walker wanders; a place a ring
  back is at the window's far edge (the window 0.11 m either side of its middle), so a kicker on
  it reads far unless he stands on it exactly. The walk faces as its place faces all the way, so
  it is made sideways, and ends with the soles 0.40 to 0.54 m apart. Traced on the low kick's
  cell (`c88c4ce4a`). A place whose feet were set a fixed width either side did not help (the
  approaches); not tried: the place's feet from the body's own stance, which skills are not
  given (`Stance.rest` is not in the stance's reading); a walk that faces where it goes and
  turns at its place.
- **The stagger after a kick**: the lean back and the wide step come after the foot is down, and
  no trace has read them.

### The legs and the rest together

- **A heading asked beside a walk is dropped, so nothing turns the pelvis under a walk.** The
  gait leaves a goal's `heading` out whenever the goal walks and sets no footing
  (`src/skills/locomotion/shared/locomotion.ts`, "A heading asked beside a walk is not carried
  out: the walk's steps turn the stance to its own"; the heading is reported unmet). Standing or
  placing its feet, the body does turn to a heading asked. Met by the head punch: a fresh looker
  saw "no hip or shoulder turn into the blow" (look `bebe6e24e88f`), and a punch thrown on the
  way cannot turn its hips into it. The record's `hips`
  is dead for the moving throw for this reason. Read in code, not measured: what a hip turn would
  be worth to a blow is not known.
- **Only the action holding the stance writes the legs' goal** (`stanceClaim`, `legsGoal`,
  `src/skills/framework/arbiter.ts`). An action on the arms cannot add anything to the gait
  under it (a turn, a lean, a shorter step, a slower pace) without taking the legs, and taking
  the legs ends the walk running beside it: a strike is thrown "on the way" only because its
  executor claims no legs (`onTheWay`, `src/minds/option/options/strike.ts`). So a moving strike
  and the walk under it cannot be shaped together; each plays as if the other were not there.
- **A strike begun too close cannot make room.** A throw admitted inside its range shoved a bent
  arm into the foe's chest (the same look: 9 of its 32 trials landed elsewhere than the head).
  The stroke holds no legs, so it has no step back of its own; the back step is another Option
  the Mind must pick first, and its evaluation has no result yet (the Ratings page, "The back
  step"). Seen in frames; whether the fist's line crossing the chest when close is the cause is
  to be read on the runs' nearest passes to the head (the proxy's plan, "Where the throws on
  nothing go").
- **The trunk leans back through a punch thrown walking** (the same look). The stroke's own
  settings for it (`lean`, `rise`, `trunkSpeed`) each read nothing over their ranges in a
  screening of 26 settings (± 0.0035 at 2775 first runs in fights), so the lean is not the
  stroke's to set there. Whether it is the stance keeping its balance against the arm thrown is
  not read.
- **A punch is admitted only under a walking speed** (`pace`, the stroke's readiness;
  `driveReadiness`, `src/skills/strikes/shared/straight-drive.ts`). Set at 0.9 or 1.1 where the head
  punch holds 1.021, it changed 9 of 1350 moments, 7 of them at 0.9; from 1.021 to 1.1 it read
  -0.0036 ± 0.0035, nothing. So the limit seldom binds today. It will if the walk gets faster:
  a body arriving at a run has to shed speed before its hand may go, and nothing prices that.
- **Thrown walking, the body bows forward after its arm and tips on the way back.** A second
  fresh looker, on the punch with its arm let go sooner (look `f75e65afd977`; 14 landed, 15
  elsewhere, 3 missed of 32; "looks false"): in both walking strips the trunk folds at the waist
  and the head drops to shoulder height as the arm goes out, and on the return a foot lifts and
  the body tips toward the foe. In the standing strips neither shows. Seen in frames, not
  measured. The stroke's part in it was read and is not the whole: its lumbar goal (`lean`)
  from 0.15 to 0.05 took the fold out for one looker and left "leans back as the punch starts,
  then folds forward" for the next, who also saw a dragging rear foot. A back-then-forward
  trunk under a walking throw is what both saw, so what is left is the walk's carriage under a
  blow. `lean` is not free to set for it either: it is in the reach the punch is admitted by,
  and under 0.15 it costs about an error of the punch's worth (-0.0024 to -0.0029 ± 0.0023 at
  2775 first runs in fights).
- **No step and no shift of weight goes into the blow.** A fresh looker on the punch with its
  rear hand held firm (look `b29f4615dfab`; 15 landed, 13 elsewhere, 3 guarded, 1 missed of 32;
  "looks false"): the stance stays narrow, the trunk leans back away from the target as the arm
  goes out ("head behind the hips", "nothing drives forward from the hips and feet"), and in one
  strip the body falls forward into the foe. The fourth looker in a row to name the trunk going
  back under the arm; this one never saw the fold forward. Seen in frames, not measured. It is
  this section's second item from the other side: the stroke cannot ask the legs for a step into
  the blow without taking them from the walk.

### The low attack

- **A low kick is priced at one point and hovers.** Its target is the centre of the nearest of
  the foe's middle segments (`targetsOf`, `strike.ts`; `centre-aim.ts`), priced as thrown now
  only inside a window about it, standing near still and facing within 0.5 rad; anywhere else it
  is priced as a walk to a spot in the window, the spot picked again every 0.2 s. Read in code.
  Of its kicks that drive, most meet what covers the trunk: its off-mark hits were the pelvis and
  the head, arms and thighs; an aim round them began fewer kicks, its target flipping as the arms
  move (the approaches). A strike priced at whatever it reaches now is the general form of both.
- **The low kick's two trials that do not land** (its cell at `cb40e4829`, both the left foot's).
  At the twin lying at (1.14, 0.11) the kick is begun and let go in its transfer, a step taken as
  it began leaving the soles 0.8 m apart; at (1.18, 0.22) no place nearer than 0.3 m back of the
  window's middle clears its feet, so that lay has no clear ground in the leg's reach.
- **What the low kick has over the front kick the Warrior already holds**: the same executor,
  which also admits a lying foe; only its record differs (no lean, its window, its times), so its
  holders gain only where that record kicks a low target better.

- **Holding, a body was walked out of the reach of the foe it was fighting.** A hold's legs were
  kept 0.9 m from every segment of every fallen body (`keepOut`, `FALLEN`,
  `src/skills/locomotion/shared/navigation/clear-step.ts`), its focus among them, where a
  strike's legs and a walk to its window leave the focus out (`Walker.kept`'s `exempt`). So each
  time nothing was priced above holding, the Warrior beside the Skeleton he had put down walked
  back until he stood about 1.5 m from its centre, out of his kick's window, and the walk back
  in was priced at 3 to 4 s. Seen in the first reading's backward stretches. A hold now leaves
  its focus out as a strike does (`still`, `src/minds/option/options/rest.ts`, `33b83bf41`):
  the backing off went (the first reading's second table).
- **Beside a foe lying, holding is priced above every walk to a kick.** Read off what the Mind
  weighed in two spells (a strip's facts): with the Skeleton down 1.9 m off, "hold" was worth
  0.43 to 0.13 and the best walk to a kick's window 0.35 to 0.00; a walk there was priced at 3
  to 4 s by a run and 5 to 12 s by the other gaits or to the other side, dealing nothing. The
  kick was on offer in no panel. A hold deals nothing by its own model (`holding`); the 0.05 to
  0.18 of a life in 20 s it was priced to deal is what the fitted leaf and the measured brings
  say followed such states in the Warrior's bouts against itself (`leaf` fitted-when, `brings`
  measured, `src/entrants/option/mind.ts`), where a foe lying is up again in seconds. Against
  the Skeleton, which lies for half a minute, it dealt nothing. A landed low kick takes 0.26 to
  0.29 of a life (the approaches), so the lines differ by far more than the Mind prices.
  Read since ([what a blow at the Skeleton takes](#what-a-blow-at-the-skeleton-takes)): the
  kick's own price there, 0.03 to 0.06 of a life, is about what a kick begun at the Skeleton
  lying takes (0.03), so the price of the kick is not the wrong one. The hold's is: beside the
  Skeleton lying it is priced to deal 0.05 to 0.2 of a life in 20 s and deals nothing.

### The Mind's prices against the Skeleton

- **The Warrior kept off the Skeleton while it stood**, pricing it as a foe that out-hits him
  (the approaches' Minds), in the fight reading's banked states, which have him 2.4 m off.
  Every body now reads the nearest measured body's records, the Skeleton the man's
  (`313c2d66c`), and in the first reading's bouts he walks in: the Skeleton is down by 6.4 s.
  Its prices are still the man's: what would measure the
  Skeleton itself: its matchups in the fight record and the fits from them (`npm run measure --
  option-standard/skeleton/empty,empty`, then `npm run measure -- option-tuned/man/empty,empty
  option-standard/skeleton/empty,empty --write`), and the pressure fitted again with its bouts
  (`research/minds/pressure-fit.mjs`).

## Working the low kick's task on the hub

- A probe of a change outside the kick's record draws into the folder the task's last look is in,
  and a probe of the committed code after it does not draw it again (2026-12-06: the folder held
  the way-in probe's reading after the hub had read the committed code). So a probe is made only
  where a commit will follow it, or the strips a looker is given are the probe's.
- The hub does not measure while a plan is changed and not committed: the plan is committed
  before the task is taken.

## Seen, not understood

- **What holding the head punch is worth in a bout changes with how far apart the two start.**
  Over 1760 bouts of the Mind against itself without the punch, by opening gap from 3.0 to 5.0 m
  in five bands: +0.114, +0.071, +0.045, +0.077, +0.119 of win rate (± 0.027 each; the whole
  +0.085 ± 0.012). The middle band is about two errors under the ends. One reading, not played
  again; if it holds, something about where the approach puts the body when it comes into reach (which
  foot, which phase of the step, at what speed) decides how the first exchange goes.

## The legs and the rest together: the way agreed

The owner, 2026-12-08, asked whether the plan coordinates the upper body with locomotion (arms
swinging in a run) and strikes with the hips and legs (leaning into a punch), keeping locomotion
and strikes apart; told the way below, "Those sound good."

- **What is there.** The run's cycle has an arm swing against the legs (`armSwing`,
  `shared/arm-swing.ts`), given to the arms where nothing else holds them (`arbiter.ts`,
  `legs.arms`). In a fight the guard sets the hands every step, so the swing is never seen: the
  run's looker, "arms held in a fixed guard". A strike cannot ask the legs for anything without
  taking them (`stanceClaim`), and a heading asked beside a walk is dropped (above).
- **The separation kept.** Each side keeps its joints; only hints pass. The legs publish their
  state (the step's phase, which foot is down, the speed) for any skill on the arms to read. A
  skill on the arms may add to the legs' goal an offset (a turn of the hips, a lean, a short
  step, a shift of weight) that the stance carries out within its own balance, or does not. One
  general means in the arbiter, no skill's own case.
- **In order, each a hub task:**
  1. A guard variation that takes the walk's swing in as it travels and holds the guard close to a
     foe (read on the run cell and in fights; the run's looker named the arms).
  2. The offset on the legs' goal any live claim may add, and the gait carrying a turn asked
     beside a walk: a stance variation that honours them.
  3. A punch variation that asks for a turn of the hips and a step into the blow, judged on whether
     its blows land harder and its fights are better.

## Ideas

- **An offset any live claim may add to the stance's goal**, a turn first: one optional field on
  a claim, added to the heading the stance is given whoever holds the legs. General (any action
  that wants the hips turned under it), and nothing where no claim sets it. It needs the gait to
  carry a turn asked beside a walk first (the heading dropped beside a walk, above), which is a
  change to the gait itself. To read before building: what share of a fight's throws are made walking against
  standing, from the picks the fights keep, since the offset already acts wherever the body
  stands.
- **Keep the walk's state at the moment a strike begins** (speed, which foot is down, the phase
  of the step) with each first run the fights keep. It costs one more column in what a fork
  holds, and it would say whether a run's worth depends on the step it was thrown from: the
  reading the gap bands above ask for, and what an approach that arrives ready would be judged
  on.

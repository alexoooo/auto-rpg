# The empty-handed Warrior's basics

**Begun 2026-12-01.** It folds in the two plans it continues, the kicker's falls (begun
2026-11-25) and the low attack (begun 2026-11-26): their open items are its steps, their findings
are kept below in brief, and their whole text is in Git at `be109760f`
(`docs/plans/2026-11-25-kicker-falls.md`, `docs/plans/2026-11-26-low-attack.md`).

## The goal, in the owner's words

On 2026-12-01: "My goal is to get to a good state with basic skills and reasonably effective
Option Mind on the empty-handed warrior. [...] I want high/low (towards standing/downed) and
punch/kick, as well as effectively moving around and getting up."

From the plans folded in: on the kick, "reducing falls of the kicker should be the main priority
now they basically work" (2026-11-25); on the low attack, "we don't have any good way to
capitalize on opponent falls" and "it doesn't have to be a stomp, it can be like kicking a football
or anything" (2026-11-24, 2026-11-26); on the kicks' bar, "If the front and low kick are working
properly, then I don't see why they wouldn't win" (2026-11-26); on the pace, "after we land the two
kicks and other changes, we can come back and see how to make fights shorter" (2026-11-27); on
pricing a strike, "Yes, queue the pricing approach" (2026-11-26). The order of the work, the
owner's (2026-12-01): the low attack, then getting up, then the rest. On punch and kick, high and
low (2026-12-01): no punch at a downed foe, "we can just have the existing punch"; and "i want the
low kick to be good enough to be useful, if no low attack is better than having a low attack, then
the low attack needs more work". On the opening, part of moving about (2026-12-01): "i want the
fighters to reliably be able to close a distance and engage with urgency -- i don't want them to
stand there and stare at each other" (today one takes a step, then the two stand facing a few
seconds before either engages). On a fall (2026-12-01): "a downed opponent is unable to attack,
they are effectively defenseless. the expectation is if a fighter goes down, it should be very bad
for them, perhaps not quite to the point of being singularly decisive, but there should be a clear
advantage to the one still standing."

Everything here is the empty-handed man (the Warrior, `option-tuned`), read on his mirror.

## How it is read

- **The scorecard**: `npm run evaluate -- scorecard option-tuned --protocol warrior-drawn`, the
  Warrior's mirror over its 216 bouts: knockouts within 60 s, downs a bout, out of reach, the
  longest stretch with no blow landing, and the figures step 0 adds.
- **The matches**, over `warrior-drawn` (144 units, 288 bouts): `npm run match -- <a> <b>
  --protocol warrior-drawn`, against the yardstick (`option-original`) and against the Warrior as
  each gate found him; with `--previous option-tuned --ablate <slot>=null` for a skill's worth.
- **A gate passes** where its reading's interval clears its bar, or, for a bar on a mean, where the
  reading meets it; a gate's reading is written under it, with its commit, when read.
- **Nothing is worse than before**: at each gate the Warrior scores at least 0.5 against himself at
  the gate before (its interval reaching 0.5), and against `option-original` no less than the
  interval of gate 0's reading on the facing start.
- **Across builds**: a match plays its subjects on one build, so the Warrior "at the gate before"
  is read in these ways:
  - the scorecard, figure by figure, against the one the gate before kept;
  - `option-original` against the floor above;
  - the gate's own bar by its ablation match;
  - where a gate changes assets, the Warrior on them against him before, as subjects of JSON
    configs, where a config can name its assets. None can today: the Mind reads its measured
    assets from fixed paths (`src/minds/option/predictions/data/registration.ts`), so that match
    is noted as not playable.
- **Every "today" below is gate 0's reading on the facing start**, except where it says "side by
  side": read before the bodies started facing each other (`3d1bb1873`), it says what the work is
  after, and no bar is set against it.
- **In order, never looping on one gate** (the owner, 2026-12-01: "i don't want to loop on one
  gate"): the gates are taken in order, each gate's work in its order. When a gate's listed work
  is all tried and read and a bar still fails, its reading and what was tried go under it, and the
  work moves to the next gate. After gate 5 the unmet gates are taken up again, each only with
  work its readings named and not yet tried. When no unmet gate has such work, the run ends and
  reports where each gate stands.
- **No search, training or retrain starts until the plan records three things** (the owner,
  2026-12-02, on the run's retrain: "I've repeatedly asked for this to be the standard procedure"):
  the authored part's score alone on its cell, on the current build (for an actor, the actor
  off); a look on the current build that it works some of the time; and, for training, the skill
  recipe's steps before a first run, each with its evidence. Where the authored part alone passes
  under half its drill's trials, the work is authored code and looks, not training; past half,
  authored work goes on toward two-thirds of the trained skill's pass share while any authored
  idea is left (the owner, 2026-12-02: "I want at least 1, but to try for 2 if there are any
  paths remaining in that direction"), each idea tried and left listed under its gate. A rule in the
  approaches never overrides the recipe's steps.
- **A long run keeps the cores busy** (the owner, 2026-12-01: "i want the CPU to be used
  effectively, i don't want it to sit almost idle for long stretches of time"): where a stage of a
  run is serial, it is made parallel, or independent work runs beside it.

## Gates

### 0. The readings exist (the Warrior on the facing start)

**Passed** (`75c6e5266`). The scorecard reads, each by side over the bout, from what the bout
records: the share of a bout with either body down and with both; each fall's seconds down, and
whether it stood again, by how it lay the most of its time down (back, front, side; `lieOf` on the
root); the life a body down loses a second while the other stands, and of the falls the other
stood over 2 s or more, those in which it began a strike (a low strike); the kicks (strikes by an
end the body stands on) followed by the kicker's own fall within 2 s; the gait and navigation
changes a second (the skill report's `running`, which now names the navigation too); and the
opening: the seconds until the two first stand within either's reach, and until the first strike
is begun. Falls, kicks and low strikes pooled over the bouts are in its summary.

*Reading* on the facing start, `option-tuned`'s mirror (`75c6e5266`, 213 of 216 bouts, the budget
out; `assets/evaluations/scorecard.json`): knockouts within 60 s 0.662 (0.596 to 0.722); downs a
bout 0.68; either body down 0.234 of a bout (pooled 39.9 %), both 0.013 (pooled 2.2 %, 5.6 % of
the time down); falls on the back 76, 43 stood again (57 %), 44.3 s down on the mean; on the front
57, 51 (90 %), 10.7 s; on a side 12, 6, 25.1 s; a body down loses 0.003 (0.002 to 0.004) of a
life a second the other stands (pooled 0.005 over 3,827 s); a low strike in 0.110 (0.060 to
0.167) of the falls stood over 2 s or more (pooled 16 of 123); 24 kicks begun, none followed by
the kicker's fall; gait and navigation changes 1.169 (1.101 to 1.234) a side-second (pooled
0.92); out of reach 0.235; first within reach 5.9 s (5.6 to 6.3), first strike begun 6.7 s (6.3
to 7.0), in every bout; silent 0.349, standing silent 0.093; the longest stretch unlanded 22.2 s;
priced dealt over given 8.68 over all choices, 9.14 with the foe clear, 5.91 striking, 6.51 down,
27.5 rising. Against `option-original` (`2541c1744`, the same code, 144 units): 0.698 (0.642 to
0.750), margin 0.215 (0.166 to 0.261), knocking him out within 60 s in 0.573. The floor against
`option-original` is this interval: a later reading's reaches 0.642.

The readings side by side before it (`be109760f`'s corrected `brings`: 0.628 against
`option-original`, silent 0.338; the `brings` it replaced, 0.747, silent 0.502) are not comparable
with these: besides the start, the scorecard then timed strikes on the world's clock, now on the
bout's. No gate measures against them.

### 1. The low attack takes a downed foe's life (high and low)

Today the front kick is the Warrior's low attack, admitting a lying foe its leg reaches; the low
front kick (the Low kick skill, `low-kick/front`) is pickable, not his. A body down loses 0.003
of a life a second the other stands, and a low strike is begun in 0.110 of the falls stood over
2 s or more (16 of 123). Side by side, 5 of 2,348 walks to a low attack reached their strike.

**Bars**, on the scorecard: a fall clearly costly to the one down, not decisive (the owner, above):
a fall the other stood over 2 s or more costs the one down at least a third of a life on the mean
(one low strike landing: the front kick dealt 0.299 a start at a lying foe on its drill), the
scorecard's `fall cost`: today 0.183 (0.131 to 0.241) a bout's falls on the mean, 0.160 pooled
over 124 falls (gate 0's rows, 214 bouts); a body down with the other standing loses at least
0.009 of a life a second (three times gate 0's 0.003); a low strike is begun in at least half the
falls the other stood over 2 s or more; knockouts within 60 s, their interval reaching gate 0's 0.662. In the
match, the Warrior with his low attack beats himself without it: score above 0.5, margin above 0.

**The measure for the low attack after gate 5** (the owner: "the skeleton falls easily, and the
warrior is really bad at attacking it when its down -- so getting this matchup to end within 60s
can be a way of measuring low attack progress"), beside the mirror's bars: the scorecard's
`warrior-skeleton` protocol, the Warrior (the subject) against the Skeleton under its body's own
Mind, both empty-handed, at `warrior-drawn`'s gaps and draws; read by its knockouts within 60 s,
and by the Skeleton's falls the Warrior stood over 2 s or more: the share he began a strike in
and what each cost it. The Skeleton is the foe alone: its play is neither fixed nor reported.
Today (`9f9586f31`, 216 bouts): knockouts within 60 s 0.032 (0.016 to 0.065); the Warrior wins
211; the Skeleton falls 4.82 times a bout and lies 51.0 s of it, and of its 782 falls stood over
2 s he began a strike in 120 (15.3 %), each costing it 0.077 of a life on the mean. Against a
Skeleton the man prices his kick and back step on rows measured against a body of 1.77 m and
79 kg, the foe's feet by hand, and his walks' time, where they leave him and the foe by hand,
their line's end not priced: the fight's measured assets are the mirror's
(`node scripts/inventory.mjs --bodies man --foe skeleton`).

The Skeleton is where the low attack is worked and measured, not what it is fitted to (the owner,
2026-12-02: "I meant for that to be a way of improving the low attack -- because the skeleton
falling frequently makes it a bigger factor in that fight. But I don't want it to only work
against the skeleton, it should also work against another warrior"). Its bar is the bout ending
within 60 s; each change also holds or raises the mirror's dealt to a downed Warrior and its kick
contact on a lying body. Nothing tuned to the Skeleton pairing alone stands for the general fix,
so its assets are not refitted for it now: that comes with the low attack after gate 5, judged on
both matchups.

Work, in order. The walks come before the refit: the refit measures the moves as they are, so it
waits until the walks reach their strike, and is done once.
0. **Which postures of the foe a strike is on offer at, a setting of every strike Option**, in its
   config, by the path every other ablation takes (none of the front kick's own). The Warrior's
   front kick set to both, standing and lying; the Warrior without his low attack is the same kick
   set to standing only, and gate 3's Warrior without his kick at a standing foe the same kick set
   to lying only. Pickable in the mind editor. No strike is low or high by itself: each is on offer
   wherever its readiness admits the target (its window and height band), and priced by what it
   measured against the foe as he stood or lay, so a strike built for one use is taken where it
   does best (the front kick, built for a standing foe, is the best low attack). This setting only
   withholds, for a match's ablation or the owner's pick, and is unset (any posture) by default.
1. The walks to a low attack kept to their strike: 5 of 2,348 reached it, so this is the gate's
   main lever. What cuts them is the search taking another line on one sample (the known issue
   below).
2. The walks round a lying body that trip the walker (on the forked bank, 16 of 80 walks to a
   kick's window ended with the walker down): read in frames, then mended in the gait or the
   navigation, where the feet go.
3. Where the front kick lands short of a lying trunk, its aim along the body (the low front kick's
   off-mark misses were the pelvis and the head).
4. The measured assets fitted again on the game steps 1 to 3 leave: the mirror's measuring bouts
   played again, plain and exploring at 0.2 (`npm run measure -- option-tuned/man/empty,empty
   --again`, then `--explore 0.2`, then `--write`). Then the gate is read.

**Not passed**: its work tried and read; three bars of five fail. What was tried:
0. The posture setting (`bf9635472`), by the ablation path, pickable.
1. The walks: what cut them most was the kick's height reach, not the search. Its window is now
   drawn in to what the leg reaches at the target's height (`0082a82be`). The walks still flipped
   to a hold mostly at a part-raised foe (median 0.28 m up), where the hold's worth jumps (+0.08).
2. The trips round a lying body: the way is swept along the lines the feet walk (`54c738a07`),
   cutting the walks that tripped from 13 to 7. About half the falls left beside a lying body are
   the stander's own re-falls while rising, tangled with the foe (gate 2).
3. The aim: of 75 low kicks, 29 were cancelled in the transfer and 9 ended with the kicker down.
   Of the 37 that drove, 7 met the trunk (61 to 150 J, 0.06 to 0.28 of a life), 11 met nothing and
   the rest arms, thighs or the head; a low kick fails at its aim, not its energy. An open-centre
   aim (the nearest segment of the region whose line from the hip crosses no other) dealt more a
   kick, 0.051 against 0.035 of a life, but began 32 kicks against 75 and took 1.64 lives in all
   against 2.63. Not kept (`24212dcfd`); its code waits in `.tmp/gate1/` (`open.ts`, `open-aim.patch`) for the read named below.
4. The refit (`ca86aabf8`): six of the seven assets. The walk times were not written; see gate
   4's opening.

*Reading* at `ca86aabf8` (216 of 216 bouts; `assets/evaluations/scorecard.json`), against gate 0:
- knockouts within 60 s 0.838 (0.783 to 0.881), from 0.662: **met**;
- fall cost 0.031 (0.018 to 0.047) a fall on the mean, from 0.183 (pooled 3.2 % over 161 falls):
  **not met** (a third);
- a body down loses 0.002 (0.001 to 0.002) of a life a second the other stands, from 0.003
  (pooled 0.003 over 2,055 s): **not met** (0.009);
- a low strike begun in 0.180 (0.115 to 0.253) of the falls stood over 2 s or more, from 0.110
  (pooled 23 of 161): **not met** (half);
- in the match, the Warrior without his low attack (`options.strike-kick.foe="standing"`)
  against himself with it: 0.510 (0.479 to 0.542), margin -0.010 (-0.030 to 0.011): even,
  **not met**.

The rest against gate 0:
- the falls: downs a bout 0.898 (0.68); either down 0.175 of a bout (0.234), both 0.015
  (0.013), 8.2 % of the time down (5.6 %).
- falls on the back: 63, 57 stood again (90.5 %, from 57 %), 18.3 s down on the mean (44.3).
- falls on the front: 120, 117 stood again (97.5 %), 9.7 s (10.7).
- kicks: 1 of 43 followed by the kicker's fall within 2 s (at a foe down 0 of 21, standing 1 of 22).
- the opening: first within reach 2.7 s (5.9), first strike begun 3.6 s (6.7); out of reach
  0.173 (0.235).
- the pace: silent 0.301 (0.349), standing silent 0.115 (0.093); the longest stretch unlanded
  9.8 s (22.2).
- gait and navigation changes 1.361 (1.319 to 1.402) a side-second, from 1.169 (pooled 1.25).
- priced dealt over given 9.29 over all choices (8.68).

Against `option-original`: 0.691 (0.635 to 0.743), margin 0.187, knocking him out within 60 s in
0.590; the floor of 0.642 is held. Against himself at gate 0: not playable (below, "How it is
read").

Time down does not limit the low attack. A fall still lasts 18.3 s on the back and 9.7 s on the
front, yet a low strike is begun in under a fifth of them, and the one standing takes less a
second than at gate 0. What fails is the kick's contact on a lying body: of step 3's 37 low kicks
that drove, 7 met the trunk, and the Mind, its assets fitted on that record, declines a low kick
worth so little.

Work its readings name, for after gate 5, in this order, each by the step of the skill recipe it
is, or as the Mind's price where it is no skill's:
1. Step 5, install and confirm: the low front kick read again as the Warrior's low attack, as the
   known issue below says where the front kick cannot meet gate 1.
2. Step 3, make it work some of the time: the low kick's contact on a lying trunk, the open-centre
   aim read once more on the refitted assets.
3. The Mind's price: the walks to a low attack read again on the refitted assets, where they flip
   to a hold at a part-raised foe.

Item 1 read at `d855a38f2` (the Warrior holding `low-kick/front`, `option-tuned+low-kick/front`, no
`--write`), against the Warrior as the game holds him on the same build:
- held as offered, at any foe (mirror, 182 of 216 bouts, the budget out): a low strike begun in
  23.3 % of the falls stood over 2 s, but the kicker down within 2 s after 242 of 605 kicks, 236 of
  488 at a standing foe (48 %); downs 3.5 a bout, knockouts within 60 s 0.462. Its predictors and
  `brings` were fitted before the variation was held, so they never saw its falls.
- a probe of its worth where it is meant (`foe: "lying"`, a posture setting not to land: the owner
  turned it down on the front kick), the mirror's 216 bouts: low struck 0.318 (0.232 to 0.406)
  against 0.132, fall cost 0.075 against 0.028, lost lying 0.006 against 0.003, knockouts within
  60 s 0.861 against 0.875, kicker falls 5.8 %; the match against him without it 0.500 (0.465 to
  0.535) over 144 units, margin 0.001. Against the Skeleton (216 bouts): knockouts within 60 s
  0.116 (0.080 to 0.165) against 0.056, low struck 0.538 against 0.149, lost lying 0.010 against
  0.005, fall cost 0.143 against 0.070.
- the low kick at a standing foe as it moves today: the kicker down after 48 % of them, the
  motion's own fault, whatever its price: authored work by the recipe (look, alone, the floor).
Its price, read at `1cd017579`: the mirror holding it measured (`npm run measure --
option-tuned/man/empty,empty+low-kick/front`, 144 bouts, no `--write`) cannot price it, as `brings`
reads by kind. Its own price is its strike profile's, which `sparring-laid` alone had made
(`f5581cb82`): 2 of its trials at a standing foe, against the front kick's 2,939. Measured again
on `sparring-feet` and `sparring-laid` (`strike-profiles.mjs`, 1,874 and 1,871 trials by foot):
at a standing foe it deals 0.23 a trial against the front kick's 0.17 to 0.20, and leaves its
kicker down after 37 % and 36 % against 6 %. Written in the tree only, its profile and predictor
(3,557 trials at a standing foe) moved every man's mirror (each man reads his foe's strikes by
every one measured on his body, `foeModel`):
- the Warrior as the game holds him, on the same 216 bouts of the mirror: silent 0.317 (0.282 to
  0.355) against 0.258 (0.223 to 0.293), knockouts within 60 s 0.815 (0.758 to 0.861) against
  0.875 (0.824 to 0.913), downs 1.03 against 0.82: worse;
- the Warrior holding it, at any foe: kicker falls 7.1 % (from 48 %), low struck 0.218 (0.146 to
  0.290), knockouts within 60 s 0.884, reached 5.4 s; the match against him without it 0.441
  (0.385 to 0.500) over 144 units, margin -0.102 (-0.153 to -0.053).
Not kept: the assets restored. The run files wait in `.tmp/gate1b/` (`feet.json`, `laid.json`).

**Authored work open**: the low front kick leaves its kicker down after 36 to 37 % of its kicks at
a standing foe, against the front kick's 6 %, whatever its price: its balance, by the recipe
(look, alone, the floor), before it is read as the Warrior's low attack again.

Its look at `95eda2f02` (`research/looks/man/low-kick-front/8f4b6366e787`): at a lying body,
passed 1 of 18, 13 never in its window (`outside`); at a standing one (`--cell kick`), 0 of 32, 26
down. The walk to a lying body fails the front kick alike on those 18 (none landed, 12 outside,
4 fell), and it is new: at `1bf8e0517` the drill's Mind (`option-drill`, now `option-ranked`)
landed the low front kick 5 of 18 there, 1 outside; today `option-ranked` and `option-base` both
leave 13 outside. The drill's spot beside the body changes side about each second, the kicker
turning back before he arrives, and where he stands at one the kick is still not admitted. The
kick's window drawn in to its leg's reach (`0082a82be`) accounts for 3 of the 13 (10 outside
with it undone); the rest came between `1bf8e0517` and today, not yet found. Paused here on the
owner's word; the low kick is worked in [footwork and the low
attack](2026-12-07-footwork-and-the-low-attack.md).

### 2. A body down gets up

Today a fall on the back lasts 44.3 s on the mean and stands again in 43 of 76 (57 %); one on the
front 10.7 s and 51 of 57 (90 %); both bodies lie 5.6 % of the time down. Side by side, 72 % of the
time down both lay, and lying the Mind took `flatten` over every way up: the fitted value priced a
body on its back as no worse than one standing.

**Bars**, on the scorecard: a fall on the back stands again in at least 8 of 10, and a fall's
seconds down average 15 or fewer, back and front; both bodies down at most a quarter of the time
down (met at gate 0: 5.6 %).

Gate 1's reading (`ca86aabf8`) after its refit:
- a fall on the back stands again in 90.5 % (57 of 63), 18.3 s down on the mean;
- one on the front 97.5 %, 9.7 s;
- both down 8.2 % of the time down.

Before that refit, both down reached 35.3 % of the time down. About half the falls beside a
lying body were the stander's own re-falls while rising, tangled with the foe (gate 1, step 2).
That is read here in frames if it comes back.

**Not passed**: its work tried and read; one bar fails, a fall on the back down 18.3 s on the
mean against 15 (gate 1's reading). The others are met: the back stands again in 90.5 %, the
front is down 9.7 s, and both lie 8.2 % of the time down. What was tried:
1. The value's price of lying (`ca86aabf8`), on the record's held-out states, as 2 dealt less taken:
   - over 8 s: a body on its back 0.006, against 0.132 standing. It no longer prices lying as no
     worse than standing, so no mend in the fit is called for.
   - over 20 s: the back 0.052, though it brought 0.018; the front 0.043 against 0.037. The back
     still looks better than it fares.
2. The way up from the back, on the mirror's measuring bouts played at `195ccd0fe`:
   - Of the 368 s spent on the back, 50 % was rising (a staged roll 3.6 s, ending on the front
     every time; a roll 2.6 s), and 39 % braced, the Mind's choice while the foe stood over it.
   - Sitting back from the front stood in 84 of 144 tries; 36 ended on the right side, 8 on the
     left, 111 of the tries struck by nothing.
   - In frames (51 tries in 48 bouts), the failures draw the knees in and tip on over the side
     the body had just rolled from, onto the back. 13 of 17 began within 0.4 s of the body
     coming off its right side; no try that stood did.
   - A part begun on a still body refused while tumbling (`tumbling`, 1 rad/s): 8 of 19 tries in
     the same bouts still tipped over, begun turning at 0.43 to 0.92 rad/s; on the scorecard, the
     back 21.8 s down, both down 13.8 % of the time down. Not kept. The cause is where the body
     lies just after its roll, not how fast it turns.
   - Not tuned: a rise of timed poses is not made faster by its times (the approaches, standing
     up, repeated), and the drill's sit-back from the front reaches 79 of 80 falls, 5.5 s an
     attempt.

Work its readings name, for after gate 5, each by the step of the skill recipe it is, or as the
Mind's price where it is no skill's:
1. Step 1, author the movement, then step 2, look at it: the sit-back from the front begun on a
   body just rolled onto its front, its fold authored to stop the turn the roll leaves (a hand
   planted on the side it rolled from), and the case added to the way-up drill, where the
   sit-back from the front stands from 79 of 80 falls.
2. The Mind's price: the brace on the back, 39 % of the time there, read against what bracing
   there brought.
3. The Mind's price: the value's price of the back over 20 s, three times what it brought, read
   in how lying is fitted.

Work, in order:
1. Read whether the value fitted at gate 1's end prices lying on the back as the record's lying
   bodies fared, now that lying costs. Where it still prices it no worse than standing, the mend
   is in how the value is fitted (what it reads of a body lying, and what the record shows lying
   cost), never a rule withholding `flatten`.
2. The way up from the back, by the skill recipe: read in frames where it fails (the roll, then
   `front-sit-back`, 7.8 s), mended until it stands most of the time, then tuned. The table's
   way-up cells for the man are its drill.

### 3. The kick earns its place

Today the Warrior began 24 kicks in 213 bouts, none followed by his fall within 2 s. Side by side
the front kick measured worse than no kick: against the punching Warrior 0.465 (0.406 to 0.524),
margin -0.090; downs a bout 2.01 against 0.97; knockouts within 60 s 43.1 % against 73.6 % (at
`49f4ce1c9`, the push kick then beside it), its kicker down after about 14 % of the kicks begun.

**Bars**: the Warrior with the kick at a standing foe wins the match against himself without it,
both keeping the low attack (gate 1's setting, the kick set to lying only; so gate 1's worth is
not counted again here): score above 0.5, margin above 0; his kicks followed by his own fall
within 2 s at most 1 in 10.

Work: the kicker's falls, read in frames by when they come (the drive, the set-down, a blow taken),
each mended in the kick or the stance's catch; then the kick's timings searched again on its drill.

**Not passed**: its work tried and read; the match bar fails. At `9e1ebb3e5`, the Warrior with
the kick at a standing foe against himself with it set to lying only scored 0.420 (0.368 to
0.472), margin -0.073 (-0.118 to -0.028), knockouts within 60 s 31.6 % against 46.9 %. The falls
bar is met: on the mirror's measuring bouts at `195ccd0fe`, 10 of 440 kicks begun at a standing
foe were followed by the kicker's fall within 2 s (2.3 %), so no fall was left to mend. What was
read and tried:
1. The kicks at a standing foe, on the same bouts: of 196 read whole, the median ran 0.11 s
   before the Mind let it go, a quarter under 0.07 s, mostly for a hold with the kick still on
   offer. The kick is let go while its strike still yields, before its blow commits.
2. The price: brings corrects the kick's dealt from its own model's 0.024 to 0.047 over its 1.8 s,
   where what followed delivered 0.007. The 30 kicks that ran over 0.4 s dealt 0.013 each and the
   kicker took 0.070.
3. The kick's timings searched again on its drill (look `cb0d78551982`; 320 trials a candidate,
   six generations, the best within 0.01 of the start's 0.1065). Confirmed against the record on
   its cell: the record's 0.1325 with 5 falls, the best 0.1320 with 7. The record is kept, so no
   match was played again.

Work its readings name, for after gate 5:
1. ~~Brings' correction of a strike it rarely sees carried out~~: read at gate 5, the kick held to
   its exit is priced about right (priced over dealt 1.42 the left, 0.91 the right, 24 forks
   each); its 0.047 against 0.007 was what followed kicks let go, not its price.
2. The Mind's price: the kick let go before its blow commits, read against what a kick carried out
   brought (0.013 dealt, 0.070 taken), once the walks' price (gate 5) is mended: a walk priced as
   far shorter than it runs looks cheap beside a strike under way.

Read again at `21601a7fe`, the walks priced as they run: the Warrior with the kick at a standing
foe against himself with it set to lying only scored 0.392 (0.340 to 0.444), margin -0.094
(-0.139 to -0.047), knockouts within 60 s 31.6 % against 50.0 %. The walks' price did not move
the bar: item 2 is open.

### 4. Moving about without waste

Today the two first stand within reach 5.9 s after the start on the mean, and the first strike is
begun at 6.7 s; gait and navigation change 1.169 (1.101 to 1.234) times a side-second (pooled
0.92). Side by side, the stance's walk took about a second from a stand before the body
travelled; the man's run reads 7.03 s against its baseline's 6.457 on its confirmation (the
exact step, `5c313dc6`).

**Bars**: the opening closed with urgency: in at least 9 bouts of 10 the two first stand within
reach no later than 1 s after the man's run would cover the starting gap, and the first strike is
begun within 1 s of that; gait and navigation changes at most 1 a second on the scorecard; the
man's run back to its baseline on its confirmation (the skill search's,
`research/skills/skill-search.mjs`).

Work, in order:
1. The opening: read in frames and in the Mind's decisions what each side does in the seconds
   before the two are in reach, which says where the wait comes from: the Mind pricing a hold or a
   short walk over closing (its prices, then what its record says closing brought), or the walk
   failing to travel (the stance's second from a stand). Mended where it comes from, in the price
   or in the walk, never a rule that forces an approach. The record shows it too: on the mirror's
   measuring record at gate 1's refit (`ca86aabf8`), no quick start or run walk longer than 1.5 m
   arrived, so the long approach is never chosen or never kept to its end; the walk times were not
   refitted for it (the opening's walks would have been timed by hand), and an opening mended is
   what gives their fit those rows.
2. A gait's switch priced as the forked record measured it, where a body flips between two walks
   of one place.
3. The run's stance and servo response under the exact step.

**Not passed**: its work tried and read; the opening's strike, the churn and the run fail. The
yardstick is the man's run as mended (`0348dc7ed`: 2.65 m from a stand in 2.685 s, 4 m in 3.21,
5.45 m in 3.70), not the run before it. What was tried:
1. The opening. Read in frames and in the travel from a stand, the start lost time three ways:
   the run's cycle entered on a near-still body; a step that does not fall to start shifts the
   weight sideways for 0.48 s; and the quick start, lifting at its time with its capture point
   still between the feet, pivoted on its bearing sole's toe and braked. Every gait's first step
   from a stand is now planned at the pace it lands with (`0348dc7ed`: the run 0.1 s sooner to
   each distance), and a pivot whose line misses the soles is the point nearest the one asked
   (`9f9586f31`: the opening walks 0.34 m in its first second against 0.22; within reach at
   2.41 s against 2.66, the first strike at 3.19 against 3.63). The unstruck falls at 3 to 6 s rose
   with it, 15 against 6 of 216 bouts, none before the two stood within reach and 1 s.
2. The churn. In a mirror bout the legs flipped among staggered, run and quick start every 0.2 to
   0.5 s. A walk let go for another way to the same place is priced as its forks measured
   (`dbb8c05f7`: 971 states of 2,000 forked from the mirror's bank at `1900414ea`, the values
   missing 0.061 ± 0.017): switches 1.364 to 1.314. Of 351 walk-to-walk changes over six bouts so
   priced, 59 kept the place, 158 went to another window and 134 came with a strike chosen.
3. The run under the exact step (the bisection's: `5c313dc61` took it from 6.591 to 6.845 s lost).
   Its actor retrained in the run's case environment, first trained here (`979a07ec7`: it found a
   strike's learner as its own), from the record's network: at 3e-4 for 3.2 M decisions and at
   1e-4 for 2.6 M. The return fell every chunk (-5.99 to -7.43, -5.52 to -7.75), and on the cell's
   even trials every checkpoint past the critic's first chunk (0.5 M, the actor as it started) lost
   0.66 to 1.76 s against the record's actor; none kept.

*Reading* at `dbb8c05f7` (the scorecard, 216 of 216 bouts), against gate 0:
- within reach no later than 1 s after the run over the gap: 216 of 216, **met**;
- the first strike begun within 1 s of first standing within reach: 140 of 216 (64.8 %), **not
  met** (9 in 10); the wait a median 0.43 s, a quarter over 1.31 s;
- gait and navigation changes 1.314 (1.273 to 1.352) a side-second, from 1.169: **not met** (1);
- the man's run on its confirmation 7.025 s lost at `0348dc7ed` against its baseline's 6.457,
  +0.568 (0.249 to 0.895): **not met**.

The rest: knockouts within 60 s 0.810 (0.753 to 0.857); downs 0.963 a bout; first within reach
2.40 s (5.9), first strike 3.22 s (6.7); out of reach 0.156 (0.235); standing silent 0.108.

Work its readings name, for after gate 5, in this order, each by the step of the skill recipe it
is, or as the Mind's price where it is no skill's:
1. ~~Step 2, look at it: the run from a stand with its actor off~~: read at `9b780db09`, it does
   not run. On the travel drill (option-base's mind, both the run and the quick run with every
   correction scaled to 0) its slowest rolling second holds -0.174 m/s (589 cases) against 1.095
   with its actor (592), it loses 13.433 s against the orders against 6.755, and reaches the entry
   in 14.3 % of cases against 21.4 %; none meets every gate either way (0 of 685, 0 of 692). Its
   cell, the run's confirmation at 120 and 480 Hz, the worse counting: 12.595 s lost alone
   (10.408 at 480 Hz) against the record's 7.905 (7.051 at 120 Hz). On
   its cell's look (`research/looks/man/walk-run-walk-run/8029dd558a71`) 0 of 32 trials pass, 17
   go down, 26 never reach the ordered pace; the strips show it crouched and shuffling in place,
   or pitching forward past its feet onto its hands and knees: no step catches the lean. Its
   verdict: it does not look like the motion.
2. Step 1, author the movement, then step 3, make it work: a start from a stand that places feet
   by balance, its first steps catching the lean longer each time up to the cycle's pace (the
   capture-point stepper the approaches name), made in code and looked at, until the run alone
   passes half its drill (`ALONE_FLOOR`), then on toward two-thirds of the actor's pass share
   while an authored idea is left. Tried, on the cell's first 8 trials alone, then its look:
   - the cycle's lean held lower (0, 0.1, 0.2 rad, the record's 0.34): 0 passed, 5 or 6 down of 8;
   - the walk handing over later (`run` 1.2, 1.6 m/s) or the cycle ramping gentler (`accel` 0.6):
     0 passed, 6 down of 8: the record's `first-lift` entry, set with the actor, handed the cycle
     a body at 0.2 m/s once it had faced the way 0.6 s, whatever its speed;
   - the run alone by its own entry (`landing`), none of the learned settings: from a stand to
     4 m/s by 8.6 s on the first trial, the first authored start that runs; on its look
     (`1441c0fc3241`) 0 of 32 passed, 17 down, 8.449 s lost against 11.159, its actor on the same
     trials 0 of 32, 1 down, 5.656 s. The trial traced falls at the stop: the order to stand
     gives a footing, which turns a run to the walk at once, at 3.75 m/s.
   - by its own entry, every trial at 4 m/s of the first 8 falls during the hold, none of the
     two at 1 m/s: the trial traced pitches over at 8.9 s, at 3.75 m/s, before its stop (at 15 s),
     its trunk from 27 to 87 degrees forward, where with its actor it holds 5 to 10 degrees;
   - the cycle's lean lower (0.1, 0.2 rad), its velocity feedback stronger (`cv` 0.4, 0.6), its
     position feedback stronger (`cd` 0.15, 0.3, 0.5, from 0.018): each 6 of 8 down, 8.75 to 12.91
     s lost: the clip's replay holds no run at pace by its gains.
   - what the actor adds at pace, read from its corrections by quarter step on the forward trial
     at 4 m/s (5 to 14 s): through the stance -1.3 to -1.8 rad/s of hip flexion (the stance hip
     extended, the trunk held up), early in the swing +1.3 to +2.0 (the thigh through sooner),
     the stance knee extended; through the cycle's servos about a pelvis lean of 0.05 rad, the
     swing hip 0.2 rad on (`hipAdd`), the bearing knee -0.28 (`kneeAdd`). Alone with those three:
     2 of 8 down, from 6; the forward trial runs upright (0 to 6 degrees), with flight, 2.4 to
     2.7 m/s for 10 s, and brakes from 2.3 to 0.9 m/s in half a second at its stop, then falls in
     the walk's handover. With the lean's gain from the pace asked doubled (`leanGain` 0.3,
     `leanMost` 0.25): 1 of 8 down, 9.24 s lost; none yet reaches 4 m/s within its entry.
     They are the authored variation's own record (`walk-run/authored`, ticked under Walk and run
     in the Arena's editor: its own gait, Authored run, beside the run, or the run itself where
     the walk and run is unticked), not the record's, which its actor runs on: its look
     (`b06b4b8e117b`, its bodies holding it in place of the walk and run), 0 of 32 passed, 8 down,
     9.192 s lost; short of the entry 24, the held speed 30, the stop's entry 26, the stop settled
     23, the facing 16, the corridor 10; the falls looked at come after the order to stop. Its
     gait on the forward trial, 4 to 14 s: airborne 0.36 of the time, 149 steps a minute, 1.05 m a
     step, 2.61 m/s; its actor's 0.29, 183, 1.24 m, 3.79 m/s; a person's at 2.5 to 4 m/s about a
     quarter to a third, 160 to 180, 1.0 to 1.4 m. It runs, its steps slower and shorter than the
     pace needs: the cycle's cadence and stride grow with the pace only past `gainsFrom`, 4.32
     m/s, and its pace rides `ahead`, 0.39 m/s, over the body's speed, so they never grow.
   - toward the pace, on the cell's first 8 trials: growing from 2.5 or 1.5 m/s, a quicker cycle
     (`period` 0.85), a stronger pace trim: 5 to 6 down of 8, from 1; the pace leading by 0.8
     m/s (`ahead`): 3.6 to 3.9 m/s at top, 5 down, the forward trial pitching over at 10.9 s,
     3 s after its top: traced, its swinging sole, the body swayed toward the bearing leg, swung
     across behind that leg, caught on it and was pushed back, and the trunk pitched over the
     feet with no sole to land on. The swinging sole landing 0.16 m out (`width`, from 0.10):
     on all 32, 5 down and 9.00 s lost against 9 and 10.06; with the pace leading too, 13 down.
     The wider landing is the authored record's (look `cdcbcc016a26`, 7 of 32 down, 9.269 s
     lost; its gait 0.37 airborne, 148 steps a minute, 1.04 m a step, 2.57 m/s); the leading
     pace not. Every trial at 4 m/s short of the entry (27 of 32); the 1 m/s trials short of
     the stop's settling.
   - the leading pace again, with the wider landing, on 16 trials: 6 down; a fall traced on a
     heading trial: the sideways sway grows until the soles land 1.2 m apart, and the run hands
     over with the trunk already pitching. The cycle places the swinging sole sideways by
     balance already (`aside`: the centre off the swinging hip and 0.25 s of its sideways
     speed; `cdSide` per m off the stance ankle): its speed gain lower (`gainSide` 0.05, 0.1),
     `contact` 0.1, `cdSide` 0.2 and -0.2, the stance ankle's sway term halved, each 5 to 10
     down of 16. A push off the stance ankle in the second half of the stance (0.15, 0.3 rad, a
     probe in code, as its actor plantarflexes there): 7 to 10 down of 16, with or without the
     leading pace.
   - that fall's landings, in the run's own heading: each sole lands on the side the centre is
     going (0.15 to 0.55 m out, about 0.1 m and 0.45 s of the sideways speed), and each landing
     turns the sway back a little faster than it came: 0.25, 0.57, 0.67, 0.86, 1.12 m/s over
     the last five steps, two steps 0.7 s, until it falls. The placement is right in sense and
     too strong in effect at this pace, which its gains lowered did not cure.
   - the swinging leg lands where the cycle asks (a probe, reverted: asked 0.20, 0.22, 0.28,
     0.35 m out from its hip, reached 0.15, 0.22, 0.33, 0.45), so the rule, not the leg, sets
     the sway; the pelvis's roll in the swinging hip's goal at a quarter to the whole of it, 2
     to 3 down of 16 alike. The capture point's landing is the cycle's rule with 0.31 s of the
     sideways speed for its 0.25 (`gainSide` 0.21): on all 32, 9 down, 7 with the narrower
     landing, 17 with the leading pace, against 5: the sway's growth is no gain of that rule.
   - forward placement by balance, the cycle's own feedback (`cv` on the pace's error, `cd` per m
     the centre is ahead of the stance ankle, from `late` 0.92 of the swing): from 0.75 or 0.6
     of it, 10 of 16 down; `cd` 0 or 0.3 (SIMBICON's sense, the record's -0.26 the other), 7 to
     10 down of 16, with or without the leading pace: the record's tuned gains hold.
   - the arms' swing against the legs (`arms`, 0.53): 1, 5 of 16 down; 0, 1 of 16 but on all 32
     8 down and 10.28 s lost against 5 and 9.00; with the leading pace 11 to 16 down. Sixteen
     trials mislead: a change is read on the 32.
   - the 5 of 32 trials at 1 m/s are walked, not run (the run never takes the legs): their stop
     is the stance walk's, which walks on about 2 s past the order and moves again as it turns
     to face, so they fail for the run with its actor too. Half the cell needs 16 passes: the
     run at 4 m/s.
   - the actor's mean outputs by phase (20 bins a step, its action and its reference's, read
     while it runs on 6 of the cell's trials) played in place of both its networks on the
     record's run (a probe, reverted): on all 32, 10 reach 4 m/s within the entry against 5
     with the actor itself, and 20 fall against 3 (10.85 s lost against 6.17); with the wider
     landing alike. The actor's mean carries the pace; what holds it up is how it answers the
     body's state, which no pattern by phase does.
   - what the actor answers: its outputs less their mean by phase, fitted on its own readings of
     the forward speed against the pace, the sideways speed, the trunk's pitch and roll and their
     rates (5,264 samples on 4 trials): at most 0.21 of any output explained, the stance hip's
     abduction by the sideways speed, the rest under 0.10. Authored as the pelvis rolled against
     the sideways speed (0.15 rad per m/s, a probe reverted): on all 32, 15 down one way, 7 the
     other, against 5. The actor answers mostly what those readings do not hold: its joints'
     angles and speeds and where its feet are.
   - the same fit on all 48 of its body readings: 0.24 to 0.53 of each output explained, its
     largest terms the phase and the legs' own angles and speeds (the swinging knee's speed and
     foot's place for the swinging knee, 0.50): a copy of the actor by those readings, not an
     answer to author.
   - what the opening needs of the run: the Warrior's mirror holding `walk-run/authored` in place
     of the record (`option-tuned+walk-run/authored`, 216 bouts, at `7d7c00c2f`, against the same
     today): first within reach 3.10 s (3.03 to 3.17) against 4.00 (3.86 to 4.14), first strike
     3.55 against 4.52, knockouts within 60 s 0.870 against 0.875, downs 0.88 against 0.82,
     silent 0.298 against 0.258, switches 1.461 against 1.392, falls from a run gait 36 against
     19. Matched against the Warrior with the trained run (`warrior-drawn`, 132 of 144 units,
     the budget out): 0.462 (0.402 to 0.523); knockouts within 60 s 0.371 against 0.466. At 2.6
     m/s with no actor it closes the gap sooner and fights about as well, its Mind's prices
     measured on the trained run.
   Left: the authored run's own falls in the bout (36 from a run gait, 28 of them while
   bracing); the actor's mean by phase as the authored run's reference, the cycle's own balance
   terms kept, read on the 20 falls the mean alone took; a start by a capture-point stepper that
   accelerates to the cycle's pace (`docs/approaches.md`); the walk
   taking the body from the braked run; the stop at 1 m/s, which no trial settles.
   The drill's gates are within a person's: 4 m/s reached in 4 s from a stand (a person, about
   1.5 s), held 10 s, stopped and settled within 2 s (a person, 1 to 1.5 s from 4 m/s).
3. Training, the recipe's steps before a first run, only once item 2 passes half alone: why the
   run's training return falls, by parity once in its environment
   (`research/learner-adapter.mjs`; `run.json` had never trained before `979a07ec7`), and whether
   its reward is the value its checkpoints are ranked by, the cell's seconds lost (the return fell
   while they rose); then the critic's warm-up and the starting spread.
4. The Mind's price: what letting a walk go for any rival costs, forked again on today's bank:
   most of the churn left is walks to another window.
5. The Mind's price: the wait after reaching, with gate 5's price: in the longest, both sides held
   and stepped back within reach for 3.8 s.

Read again at `21601a7fe`, the walks priced as they run (gate 5), on the scorecard:
- within reach no later than 1 s after the run over the gap: 148 of 216 (68.5 %), from 216,
  **no longer met**; first within reach at 4.00 s, from 2.40;
- the first strike begun within 1 s of first standing within reach: 188 of 216 (87.0 %), from
  64.8 %; the wait a median 0.30 s;
- gait and navigation changes 1.392 (1.351 to 1.430) a side-second, from 1.314.

Why the opening slowed, on the mirror's measuring record at `21601a7fe` (144 bouts), its
decisions before the two first stand within 1.6 m: 5,141 holds taken of them, against 550 at
`f0e2204d5`. A walk to a window from the start is priced as long as it runs, 2.5 s; a hold is
priced by its model and what `brings` read each second of a hold brought in the record, where the
foe walked in: at 3 m apart, the foe closing, about 0.36 dealt against 0.20 taken over its 20 s,
from its first second. Each side reads the other as coming, so in the mirror both hold. On today's
record holds dealt 0.0013 a run where `brings` priced 0.0093. Waiting costs nothing but through
initiative, and initiative favours the hold (gate 5's pace reading): a blow priced from the first
second counts for more than one after a walk.

Tried: `brings` refitted on that record alone (its 144 bouts; the hold 0.0045, not written). The
opening was mended, within reach at 2.92 s and in time in 171 of 174 bouts, the first strike
within 1 s of reaching in 94.8 %; but within reach the bodies stood silent 58.5 % of a bout, its
strikes priced 3.13 times what they gave, knockouts within 60 s 9.2 %. A correction read from one
play of a changed Mind swings the next the other way. Not kept.

Work these name: a hold priced as forked holds held to their end measure it, as the walks are,
not by what the Mind's holds brought while it kept them.

Tried at `21601a7fe`: `brings` fitted on forks held to their end (`fork-bank.mjs --pick` on the
mirror's bank at `21601a7fe`, 11,156 states, and the first decisions forked whole; 45,114 forked
roots, 4,030 of the record's beyond their span), an open Option held 3 s: at range a hold deals
nothing its first second, and held 1 s against 3 s at 1.5 to 2.5 m it dealt 0.0012 a second
against 0.0118 (300 states). On held-out forks the fit reads standing dealt 0.0471 against 0.0445
done (correlation 0.42), where the asset in place reads 0.0303 (0.32); taken 0.0470 against 0.0450
(0.38), where the asset reads 0.0237 (0.16); the walk's dealt 0.0496 against 0.0465, from 0.0223.
On the scorecard against the one `21601a7fe` kept, figure by figure:
- within reach in time 215 of 216 (99.5 %), from 148, first within reach at 2.73 s, from 4.00;
  the first strike within 1 s of reaching 141 of 216 (65.3 %), from 188;
- knockouts within 60 s 0.704 (0.640 to 0.761), from 0.875; downs 1.31 a bout, from 0.82, falls on
  the back 82, from 41, lying 29.2 s each, from 18.7; silent 0.384, from 0.258;
- kicks begun 4, from 48; the priced dealt over given of the choices held through 2.57, from 1.51;
- switches 1.409 a side-second, from 1.392.

It mends the opening and breaks gate 5's knockouts, so it is not kept; the code that fits on forks
first stays (`research/minds/spans.mjs`), the fit not written.

### 5. A reasonably effective Mind, and shorter fights

Today the mirror knocks out within 60 s in 0.662 (0.596 to 0.722), and the priced dealt over given
reads 8.68 over all choices (5.91 to 27.5 by what the foe does).

**Bars**: the mirror knocks out within 60 s in at least 0.75 (side by side, the punching Warrior
read 0.736, the Mind before the shared defaults 0.745); and the scorecard's priced dealt over
given between 0.8 and 1.25 in every slice.

Work: the strike's price, every start a number (queued by the owner): every feature of a start a
number in the nearest trials' distance, its span fitted by the error of predicting the profile's
own trials held out (replacing `NEAREST`, `STANCE_SPANS`, `STRUCK_SPANS`, `HELD_SPANS`), and a
reading whose nearest trials are far leaning toward a broader mean. Then the pace, if the bar is
not met: aggression and initiative read again on the mirror.

Read at `f0e2204d5`: the queued work's aim, the strike priced better, is carried to where the
Warrior's prices come from. Since `eed587bcb` he prices a strike by its skill's predictor, fitted
offline over every start's numbers and categories, levels few trials began at read nearly as the
rest; the nearest trials (`nearest.ts`) price only the guesses by hand and the renderer's fire.
1. The bar's reading: the 8.68 (9.17 at `dbb8c05f7`) was the choices let go. An Option is priced
   as run to its end (its line's step, `brings` correcting it by what each second of the record
   brought), and a strike chosen at 1 to 3 m and let go at the next look gave nothing against it:
   held through, 1.45 (1.11 to 3.20 by slice); let go, 14.86. The scorecard now reads dealt over
   the choices held through (`f0e2204d5`), which lean to those going well.
2. Unselected, by forks (`fork-bank.mjs --pick`: each state of a bank of the mirror at
   `f0e2204d5`, 11,319 states, its own pick held to its exit, 4 nudges): the strikes are priced
   right, 0.49 s, 0.0355 dealt and 0.0222 taken against 0.46 s, 0.0332 and 0.0214 done (540
   forks of 1,590 states), 0.86 to 1.11 by range. The walks are not: priced 0.60 s, 0.0200 dealt
   and 0.0139 taken against 1.64 s, 0.0505 and 0.0575 done (2,633); a second of one deals as
   priced and takes 1.5 times its price. Held walks that arrived ran 1.70 s against 0.65 priced,
   their window 0.25 m off or less a median 0.8 s and a tenth over 3.4 s: arriving is the window
   reached with the limb ready, so it waits on the limb's last blow and chases the foe. The walk
   times are fitted on the record's walks that arrived, the Mind holding them; it lets the slower
   go at a look before, so they are timed short.

Work these name: the walk times fitted on walks forked and held to their end (`walk-fit.mjs`), the
record's read only beyond their span; then the bar, the switches and the strike after reaching
(gate 4), and the kick against none (gate 3) read again.

Read at `21601a7fe`, the walk times fitted on 22,160 forked walks (the picks above, and the first
decisions forked whole): on held-out forks off by +0.12, +0.04 and -0.12 s (quick start, run,
staggered), where the asset before was off by -0.90, -0.89 and -1.30. On the scorecard:
- knockouts within 60 s 0.875 (0.824 to 0.913), from 0.810, **met**;
- the priced dealt over given of the choices held through 1.51, from 1.45, 1.16 to 1.67 by range
  within 1.5 m, **not met**;
- downs 0.82 a bout, from 0.96; out of reach 0.210, from 0.156; the opening slower (gate 4).

Against `option-original`, 0.712 (0.656 to 0.764), margin 0.196: above the floor.

The pace, read on the mirror at `21601a7fe`, each a setting of the Warrior against the one in
place, on the scorecard:

| Setting | Knockouts within 60 s | First within reach | Switches |
|---|---|---|---|
| in place (aggression 4, initiative 0.3) | 0.875 | 4.00 s | 1.392 |
| initiative 0.45 | 0.474 | 19.9 s | 0.935 |
| initiative 0.6 | 0.000 | 63.1 s | 0.418 |
| aggression 5 | 0.852 | 3.76 s | 1.354 |

None is kept. Initiative slows the fight: the hold at range is priced as dealing from its first
second (gate 4), so a cost on delay counts against the walk.

The plan is done when gates 1 to 5 pass; it is then deleted, what worked moved into the skill
recipe and the approaches. A run that ends with gates unmet (above, "In order") leaves the plan
with each gate's reading under it.

## Authored work open

Skills whose record holds a learned actor installed before its authored part was looked at alone
(the skill recipe's training gate): each owes a look alone, and authored work until it passes half
its drill and toward two-thirds of the actor's pass share.

- [ ] `walk-run/walk-run`, the man's run (`learned`): gate 4's second item; alone, 0 of 32 pass;
  its authored work goes on in `walk-run/authored`.
- [x] `straight-punch/moving`, the man's punch (`network`): alone 19 of 32 pass (0.59), with its
  network 26 of 32 (0.81), 73 % of its actor's share, past the aim (`572f3ad55132`).

## The known issues carried over

- [ ] **Walks to a lying foe are cut**: of 2,348 walks to a low attack begun with the foe down
  (`c7a180243`), 5 reached their strike; at 80 % of their ends the window was still on offer and
  the Mind took another line worth a median 0.156 more, the walk having had one run of the search.
  Twice the runs a decision read even (0.491). Gate 1.
- [ ] **The gait churn**: above. Gate 4.
- [ ] **The low front kick's try**: 0.088 at 120 Hz (0.058 at 480 Hz), 15 falls, 34 of 80
  `beyond` (`45248399d`); forked as a skill added, its walks arrive 0.30 s later than modelled and
  its strike dealt 0.009 against 0.078 modelled. Pickable, not the Warrior's; read again if the
  front kick cannot meet gate 1.

## What the folded plans found

- **The kick's motion**: the push kick threw the trunk back like a seesaw and is removed; the
  authored front kick (chamber, extension along the line, retraction, `frontKickExecutor`) looks
  like the motion, its leg firm and straight at contact (`eb2aa9f79`), its trunk upright (lean
  0), its line aimed 0.17 m over the mark (`aimAbove`); a bare foot spares the first 36.8 J of its
  share, so a light kick takes nothing. The set-down is the stance's own catch, not a step back.
- **The low attack on the drill** (`sparring-laid`, 80 starts at `866e4f1b2`): life dealt a start,
  the front kick 0.299, the low front kick 0.357, the stomp 0.044; the kicker down 2, 27 and 36
  times; the stompers fell walking round the body to a window at its side. The stomp, 2.5 s of
  weight shift and chamber before a 0.3 s stroke, is removed (2026-12-01).
- **Why the Mind would not throw a low strike**: `brings` credited each Option only until the
  next pick (0.04 to 0.15 s, before its blow lands), so strikes were read to deal nothing and the
  walks beside them to deal; the record now keeps until when each ran (`e718698fc`), the exploring
  play runs a drawn Option through (`924cb3630`), and `brings` corrects each Option's own price
  rather than replacing it (`be109760f`), so an Option the record never saw keeps its price.
- **Time down**: most of it is both lying by choice, the fitted value pricing a body on its back
  as dealing more than one standing (gate 2).

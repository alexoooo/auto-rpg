# A cheaper proxy for full fights

**Begun 2026-12-06.** The owner: "what i really wan is to have an effective way to develop skills
(and other Mind work)... some curricumum of increasingly difficult tests, that are meant to serve
as a cheap proxy for the full feedback cycle. how do we do this in a simple and general way?"; "i
want this done in a general and simple and systematic way. i don't want any hard-coded
assumptions or hacks"; "deally, i want the drills to reflect what happens in real fights. i am
open to get there."; "i want to unify the drill/rung to be unified into a curriculum that can be
used for fast iteratino of skills development"; "ok so i want to have a cheaper proxy to the full
fights, how far are we to getting there?"

*Status: built, not yet proven. A proxy is found, and it told the three changes of the head
punch it could be checked on the way their full fights did. A probe now plays its moments by
themselves, on a tree not committed. Left: its exact check and its time on a real task, and
holding it to the fights over the changes the head punch's new task makes.*

## What a change costs to read now

From the hub's record (`hub/log.jsonl`): a probe that looks and reads no fights took 95 s at the
median (93 of them, the longest 438 s); a measure with its fights read took 784 s at the median
(59 of them, the longest 7217 s). A skill is developed over tens of changes, so the fights are
what a change waits on.

## Why the levels there were did not serve

Over the head punch's task no level of its drill (its cell, a target moving, a foe stepping,
guarding, punching back, the strike forced at drawn moments of fights, `fights-twin`) told a
change the way its fights then did: 21 to 31 changes read on each, none agreed (`foretold`,
[the hub's record](../../src/app/hub-record.ts)), and its training raised every level with its
fights unmoved. A plain sample of the fight states does not serve either: 480 of the 968 told the
change that won in 28% of draws.

## The proxy: the moments a skill first runs in its fights

A fight reading forks banked fight states and plays each on for a few seconds, the Mind holding
the skill ([`fork-bank.mjs`](../../research/minds/fork-bank.mjs)). Until the skill first runs, a
fork is the same fight under any code that changes only what the skill does. So the first run in
each fork is one moment of a real fight, chosen by the Mind, met under both codes: what its side
dealt less what it took over a span from that pick (`firstRunsOf`, `SPAN`, a third of the fork,
[`fight-runs.mjs`](../../research/skills/fight-runs.mjs)), named by its state, its trial and
every pick before it, so the same name is the same moment.

Over the head punch's saved forks (3 s forks, a 1 s span), each moment set beside the same moment
under the code before:

| The change | The moments | Its whole forks |
| --- | --- | --- |
| the arm that won it (`cb316c440` to `4dc1336ac`) | +0.0076 ± 0.0030 at 1023 | +0.0029 ± 0.0013 |
| the training that did nothing (`cc3e8333a` to `cb316c440`) | +0.0012 ± 0.0029 at 1023 | +0.0008 ± 0.0014 |
| an earlier gain (`6e2fe0f3f` to `cc3e8333a`) | +0.0130 ± 0.0039 at 546 | +0.0025 ± 0.0020 |

The punch ran in 36% of the forks and a moment is a third of one: the moments are about an eighth
of what the side holding the skill plays, and a fight reading plays each state again not holding
it. Played by themselves they would be an eighth of a fight reading's play or less. That is
arithmetic, not yet a measured time.

## What is done

- [x] The moments read as a level of a skill's drill (`FIRST_RUNS`, "its first runs in fights"),
  from the forks its fights already play, kept with the code's drill and held to its fights on
  the task's page with every other level (`foretold`). It plays nothing more. It also fixed the
  low kick's runs being read as none (`ownRun`). `969a5573d`
- [x] One curriculum for a skill, declared with the table's skill (`Skill.curriculum`,
  [the table's cells](../../src/evaluation/table/cells.ts)): its cell first, harder levels in
  order, its fights last, named on its task (`curriculum`). A probe to a level (`POST
  /tasks/<id>/probe { "by", "to": <level> }`, `look.mjs --climb`) plays up to it, draws no strip
  and reads no fights. `65b2cd775`

Main is pushed and this machine's hub runs it (2026-12-07).

## What is left

- [ ] **Run what is landed.** A hub on this code reads an open task's baseline again once, with
  its first runs; the first probe to a level is `look.mjs --climb`'s first play.
- [x] **Play them by themselves** (the owner, 2026-12-07: "push, restart the hub, and build it
  now"). A probe to "its first runs in fights" plays, on the tree as it stands, committed or not,
  each fork of the baseline's fights in which its Mind ran the skill, from the fork's own save and
  under its own nudge, no further than a span past the skill's first run (`fork-bank.mjs
  --moments`, `rollout`'s `stop`), read as a whole fork is and named the same, so it is set
  beside its baseline's as every level is (`drillSaid`). No moment is saved apart: a fork is the
  same fight up to the skill's first run, so playing it again to there is the moment, with a Mind
  that got there as the fight's did, where a save loaded mid-fork starts its Mind cold. It costs
  the forks the skill ran in, each to its first run and a span, and none of the forks not holding
  the skill.
- [ ] **Its check, exact.** A change that moves nothing the game computes, probed to that level,
  reads +0 ± 0 at every moment asked.
- [ ] **Time it.** The level's seconds beside a fight reading's, on one task.
- [x] **Put it in each curriculum**, the level before its fights (a task's `curriculum`).
  Whether `fights-twin`, which told nothing of the head punch's fights, then leaves is the
  owner's word.
- [ ] **Hold it to the fights** over the changes to come (the owner, 2026-12-07: "i want you to
  keep going until the cheaper proxy works effectively. in order to validate it, continue
  improving the high-punch, i want to get its win rate as high as possible vs not having it --
  with the help of the cheaper proxy"; its task, `man-straight-punch-head-mxctgs8j`), on each
  skill worked (the low kick next), at the fights' length now (6 s forks, a 2 s span; the table above is of 3 s and 1 s).
  The tally is the task's page (`foretold`).
- [ ] **Search and train on it.** A search and a training run name a level of the curriculum,
  where each now names a rung of its own
  ([`skill-search.mjs`](../../research/skills/skill-search.mjs)).
- [ ] **A bar read from it**: whether a skill can reach its bar, read from this level before its
  fights are.

## What it cannot tell

- A change to when the Mind takes the skill (its price, its window) moves the moments
  themselves. Such a change is read by its whole fights.
- What a run brings after its span.
- A skill the Mind seldom takes gives few moments.
- The evidence is one skill and three changes.

## What waits on the owner

- Whether `fights-twin` leaves the curricula once the moments stand in for it.

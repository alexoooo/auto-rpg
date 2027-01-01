# The hub's less common requests

`GET /tasks` gives each task and its next steps, and the comment heading `hub/server.mjs` and
`hub/skill.mjs` every route. Here are the requests those do not spell out. Each takes `by`, and a
`tree` it takes is a worktree standing unchanged on a commit of main.

## Whom the work is on

[`hub/focus.json`](../../hub/focus.json) names the fighters being worked on, a body and what it holds. The hub refuses every request that
names another, by configuration, by entrant or by the record's id, and draws no other as an opponent; `scripts/fingerprint.mjs` plays
that file's `cases` where `--only` names none. A walk is measured with what those fighters hold and nothing else. It is the owner's to change, and is read afresh each time. The Crypt keeps its own foes.

## What holds a skill back

`POST /tasks { by, workflow: "skill", body, variation, cell, hours, requirements }` opens a task. `requirements` is what was asked for, in the words of
whoever asked, a sentence each; more are added by `POST /tasks/<id>/required { by, requirements }`, and none is taken off.

The look's question is yes or no: would whoever asked for this know it as what they asked for? `POST /tasks/<id>/verdict { by, looks, fails, besides, motion, note }`:
a no names in `fails` which requirements are not there, word for word, and is refused without one; any other fault goes in `besides` and holds nothing back.
The owner may overrule either answer on the page. Without a yes on the skill's code and settings as they stand
(`unseen`, `hub/recipe.mjs`) the hub refuses:

- any fight with it: first runs, moments, drills of kept fights, bouts, the Crypt, a fix's check;
- its prices and every run of its task;
- a requirement marked met: `POST /tasks/<id>/met { by, requirement, evidence, note }`, `evidence` pictures or videos taken in the game;
- closing it done, which also needs each requirement marked met. Closed otherwise it is not met, what is missing said first.

The hub cannot tell whether the words are those of whoever asked, or whether the pictures show what is said of them. The yes covers the skill's own
code and settings: a change to the body or the physics does not ask for it again.

## A skill in whole games

A skill is judged on the next seconds of kept fights, minutes of work, and nothing longer is played by itself. Where those cannot tell, or
the skill should pay over longer, whoever holds its task asks for its mirror, `POST /tasks/<id>/run { by, run: "mirror" }` (220 whole bouts,
about ten minutes), and then for a set of the Crypt with it as the one change (its answer's `minutes`). Either, on the code measured, counts
in the verdict (`whole` in the task) before the seconds do. A set of bouts asked again (`POST /lapses`) plays one bout in nine first, and
keeps the last play where they come out the same.

In what the hub says, "±" is one standard error; a range, "a to b", is 95 in 100.

## A way up on the whole rise

Open the skill task with `rising: { control, isolated: true }`, or fix the comparison on an open one
with the first `POST /tasks/<id>/rises { by, control }`. `control` is the technique to rank first on the
other side; `isolated` leaves each side its own ascent alone. The paired rises replace the task's
decision forks, search and install runs.

- **Train**: `POST /tasks/<id>/rises { by }` plays the committed change on the
  [way-up drill's twins](rising.md#the-way-up-drill), at `hz` 120 or 480.
- **Trace** one to four training falls: `{ by, trials: ["open 11.25", "bout 2.5/0.5"], seconds: 4,
  every: 0.05, strips: true }`, with `paired: true` for the control too. The answer's `trace.dir` holds
  `trace.json` and the strips. Times are from takeover, positions and velocities in world axes, `over`
  the centre's x and z from the support, `load` shares of body weight, `tilt` sole tilt cosines,
  `rotation` the pelvis quaternion (x, y, z, w), angles in radians.
- **Confirm** once a committed code, after a look that says it is the motion: `{ by, confirm: true }`.
  At 120 and at 480 Hz it asks for one stand with the new way up, less mean time to stand, fewer rises
  over `STAND_WITHIN` and no more failures.
- `GET /tasks/<id>/rises` gives the latest of each, fall by fall.

**Two fighters tangled on the ground**, for diagnosis only: `POST /tasks/<id>/entangled { by, fighter,
against, gap, left, legs: true, after: 0, strips: true }` plays a bout of `GET /lapses/<fighter>` to the
first push between the two with both down, then each ascent from that save. `{ by, shoves: [1, 2, 3, 4],
strips: true }` sets the tangle up by sweeping both fighters' legs instead (`opponent` names another
body). `GET /tasks/<id>/entangled` gives the latest.

## A saved AI as a fighter

An AI from a file (`src/minds/package/`) fights like any other. Its configuration's `mind` is `{ kind: "package", file, settings }`, `file`
the name of one in `assets/ai/` without its ending, with `skills: []`. It is a fighter, an opponent or a `beside` of `POST /lapses`, a side of `POST /strips`
and a fighter proposed for a rating. A file that is not here is refused before anything is recorded.

It does not show what it decides, its balance or its feet. Of its side a set of bouts reads who won, the life, the falls, the blows, the way it went and
what it says it is doing; its strikes, its stance and its landings are left out, never counted as none. What reads those or sets a Mind's parts
refuses it: moments, drills, forks, measures, sizes, the Crypt and a skill's panel.

## An installed strike's falls

1. On clean main, `POST /lapses` with the holder, the opponent and `starts`.
2. Open the task with its `hours`, `maxUntouched` and `regression: { commit, fighter, against, starts, stage }`, or pin
   it once on an open task with `POST /tasks/<id>/regression` (`by: "owner"`).
3. Commit the fix and post the same `/lapses`.
4. `GET /tasks/<id>/regression` reads both sets, as the close does: falls with nothing touching fewer and
   within the limit, the score and the repeated hits no worse by more than two standard errors.

**Repeated hits in one opening**: `GET /tasks/<id>/repeats?fighter=<holder>&against=<foe>&stage=<drive stage>`,
with `commit`, `gaps` (comma-separated), `within` (seconds) and `minimum` (openings) where wanted.

## A plain fault mended

1. Commit the mend on main as a setting, its default unmoved.
2. `POST /tasks { workflow: "fix", by, broken, commit, checks }`: `broken` in a sentence, and `checks: [{ play, ... }]` the plays
   that decide it, `play` a route (`/lapses` with `beside`, `/tasks/rootbound` with `changes`), each at most once, and the rest what
   that route is asked. A mend met both in the Crypt and in ordinary bouts names both.
3. The hub plays those checks before all else that waits, nothing in their place, and refuses the mend at the first that reads it surely
   worse: in score or falls in bouts, in wins, time to clear or falls in a set of the Crypt.
4. Where none does, commit the mend as the only code, start the hub on it, then `POST /tasks/<id>/applied { by, commit }`: taken once
   its setting can no longer be picked. Until then nothing else is played.
5. `POST /tasks/<id>/drop { by, why }` closes it as not done.

## A study: many ideas towards one goal

What a study is made of is in [`hub/model.ts`](../../hub/model.ts), how it decides in [`hub/study.ts`](../../hub/study.ts).
One is open at a time on a contest: the Crypt (`"crypt"`), or one skeleton lying limp on open ground (`"fallen"`), 90 s a start, for
his kick at a fallen foe. The second has far less luck in it, so a change to the kick is found there in far fewer starts; what it
confirms has still to be shown in the Crypt and in ordinary bouts, as a fix with both checks.

1. `POST /tasks { workflow: "study", by, question, contest, figure, worth, hours, guards, target, fighter }`. `figure` is the one that
   decides, `worth` the smallest gain worth finding in its unit, `hours` the machine hours it may spend. Optional: `guards`, figures
   that may not get worse and by how much is let pass (`{ won: .03 }`); `target`, what the figure must read; `fighter`, settings laid
   over the game's own. The hub plays the fighter as he is on 48 starts.
2. `GET /tasks/<id>` gives his means, the logs to read for what still goes wrong (`sets`), what each figure is (`figures`), and every idea
   closed before on this contest (`tried`). Its `next` says how many starts `worth` needs and how many the hours left play.
3. `POST /tasks/<id>/propose { by, hypotheses: [{ claim, evidence, change, mechanism: { figure, change }, gain }] }`, up to 16 open at once,
   and they share the starts, so propose several. `change` is the settings it makes, `{ mind?, skills?, party? }` on the Crypt; `mechanism` what it does directly,
   by one of the other figures (a count falls too where the fight ends sooner); `gain` how much better the deciding figure gets, at least `worth`. A change closed before is refused without
   `revisits`: what is different now. More may be proposed while a set plays; they join the next.
4. The hub plays sets of 96 new starts, every open idea on in half of each. **Screening**, an idea is refuted once its readings rule out
   its mechanism, show the deciding figure worse or break a guard, and picked once they read well. **Confirming**, only starts since then count: confirmed, it
   joins the fighter the next are laid over. It is confirmed for whatever it surely betters, the deciding figure or a guard's, where none gets worse past
   what is let pass. `worth` only stops the looking: an idea that betters nothing surely and whose gain is surely under it is unresolved, as is
   one the starts could not tell, and neither is evidence against it.
   A `gain` it answers with is the figure with the idea on less with it off, so on seconds to clear one below zero is sooner.
5. It ends when the target is read, the hours are spent, or `POST /tasks/<id>/close { by, why }`.
   `POST /tasks/<id>/withdraw { by, hypothesis, why }` takes one idea out.

**What is confirmed is not in the game** until it is committed as its default. An idea that needs new code is first committed as a setting, its
default unmoved, and the hub started on it: a set plays the commit it begins on, and refuses a checkout with changes not committed.
A set stopped, or cut short by a restart, goes on with `POST /tasks/<id>/play { by }` or `POST /resume { by }`; its starts already played
are read from their logs.

## A network trained

`POST /trainings { by, environment, seed, decisions }` trains on main's commit an environment of `research/minds/environments/`
([the guide](../recipes/training.md)), in turns of about half an hour with the queue's other jobs between. The environment names as its
`reader` the script that plays a policy kept, whose arguments are at the head of [trainings.mjs](../../hub/trainings.mjs).
There is no such environment now: [the last](../approaches/minds.md#choosing-without-a-search) and its reader,
`research/minds/choice-read.mjs`, are to be copied from `e4a609f67`.

1. What the learner began as is read first, beside its preset's own chooser: `twins` says how many bouts ended the same, and
   any that did not is a fault of the environment.
2. `GET /trainings/<id>` gives the decisions made, the trainer's last lines and a reading a policy kept (every `keep` decisions),
   each on the same `starts`. Its log is under `.tmp/trainings/`.
3. `DELETE /trainings/<id> { by }` stops it and `POST /trainings { by, id, decisions }` goes on with it, to more decisions where given.
4. The best of several readings is partly luck. `POST /trainings { by, id, more: { <decisions>: <starts> } }` reads a policy again
   on more starts, the first of them those it was read on, so only the rest are new. 0 names what the learner began as.

## A strike's throws, one by one

`POST /throws { by, body, loadout, skill, foe, throws, seed, settings }` throws a carried strike (`skill`, its name in the table) as
each of `settings` (`{ name, variation?, tuning? }`, the variation as `skill/variation`) from the same starts of `seed`, half standing and half walking in, and sets each against
the first, start by start. He throws only where the strike says it is ready, so starts are drawn until each has `throws` that the first threw from too. `foe` is `struck`, a Warrior standing, `round`, one going round him, `press`, one walking in on him,
or `none`: he is seen and nothing meets him, so only the motion is read. The log, under `.tmp/throws/`, says how far the hips and the chest turn, how high the hand winds, how fast
and how square the edge goes, who fell, and what the blade met and took, and of its hard touches
how many its edge faced squarely and how many of those were read as a cut. Beside it are each throw's figures (`.json`) and strips of
the first standing and the first walking throw, from the side and from ahead. A motion being worked out, a variation
that has not landed or a `tuning` over one that has, is thrown only with its skill task open and its look judged, yes or no.

## What an opponent costs

The foe-pressure estimate, measured in bouts and fitted (`GET /tasks/pressure`):

1. `POST /tasks/pressure { by, pairs: [[entrant, entrant]], gaps, split }`, the observer first, `split`
   `train`, `test` or `final`. A log's filename before `.log` is the run's id.
2. `POST /measures { by, fits: ["pressure"], records: [run ids] }` fits a candidate and its report
   ([the fit](../../research/minds/pressure-observed.mjs)). It refuses final runs.
3. `POST /tasks/pressure { by, replay: <test id>, minds: [presets] }` plays three seconds from the same
   saves under each.
4. Install with `node scripts/data-file.mjs <fit> assets/minds/observed-foe-pressure.bin`, and decide in
   whole fights on starts kept for it.

Skills are compared with this estimate and both seats' other settings held fixed.

## The Crypt's fights

`GET /tasks/rootbound` lists the sets. `POST /tasks/rootbound { by, set }` plays one, or the seeds of a few
starts (`"1112,1147"`), with a Warrior `mind`, his `skills`, what he holds (`loadout`, `[left, right]`), the `party`'s Commander and a `tree` where
wanted; `places: true` keeps each decision's places beside a body lying, the ways there and how each body
lies. A run still fighting after 180 s is incomplete. `single`, `cover` and `arena` are controls and are
never counted with the clears. Versions are compared on the same starts, start by start.

`POST /tasks/robbed { by, seeds, layouts?, hp?, dead?, tree? }` plays the Robbed Crypt, each seed in each layout, and says how each start ended,
which areas he saw and the longest time with nobody hurt and no new floor seen; 60 s of that is stuck. `hp` gives the hero enough life to reach
the far end. `dead` (0 to 2) is how many lie among the tombs and get up; of all who lie, the log says how many were stirred and were up
within 30 s. It is asked of a change to how a level is laid out or explored.

**Several changes are read from one set** with `changes: [{ name, mind?, skills?, party? }]`, each what it sets
of the `mind`, `skills` or `party` the request gives whole. Each is on in half the starts and balanced against the others, by a
start's place in the set, so each is read from all of them: eight cost what one does. The log ends with each change's wins, time to
clear (180 s where not won), falls, wins with no gap over 10 s between damage and the rest of `figuresOf` (`hub/crypt-starts.mjs`), with it
and without, and the 95 in 100 interval of the difference. Two that set the
same thing are refused. Where the mind given lists its Options, a change sets one's settings by its kind:
`mind: { options: { "strike-low-swing": { skill: { follows: 1 } } } }`. **What it does not tell**: a change is read averaged over the others being on or off, so one that helps
only beside another shows weakly. Those that win are played together once, against today's.

`GET /tasks/rootbound?set=<log>&beside=<log>` reads two sets already played, on any code, start by start where both played one.

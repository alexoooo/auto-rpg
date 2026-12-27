# The hub's less common requests

`GET /tasks` gives each task and its next steps, and the comment heading `hub/server.mjs` and
`hub/skill.mjs` every route. Here are the requests those do not spell out. Each takes `by`, and a
`tree` it takes is a worktree standing unchanged on a commit of main.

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

## An installed strike's falls

1. On clean main, `POST /lapses` with the holder, the opponent and `starts`.
2. Open the task with its `worth` and `cause`, `maxUntouched` and `regression: { commit, fighter, against, starts, stage }`, or pin
   it once on an open task with `POST /tasks/<id>/regression` (`by: "owner"`).
3. Commit the fix and post the same `/lapses`.
4. `GET /tasks/<id>/regression` reads both sets, as the close does: falls with nothing touching fewer and
   within the limit, the score and the repeated hits no worse by more than two standard errors.

**Repeated hits in one opening**: `GET /tasks/<id>/repeats?fighter=<holder>&against=<foe>&stage=<drive stage>`,
with `commit`, `gaps` (comma-separated), `within` (seconds) and `minimum` (openings) where wanted.

## A plain fault mended

1. Commit the mend on main as a setting, its default unmoved, with a test that fails without it.
2. `POST /tasks { workflow: "fix", by, broken, commit, test, check }`: `broken` in a sentence, and `check: { play, ... }` the one play
   that decides it, `play` its route (`/lapses` with `beside`, `/tasks/rootbound` with `changes`) and the rest what that route is asked.
3. The hub plays that check before all else that waits, nothing in its place, and refuses the mend where the play reads it surely worse:
   in score or falls in bouts, in wins, time to clear or falls in a set of the Crypt.
4. Where it is not, commit the mend as the only code, start the hub on it, then `POST /tasks/<id>/applied { by, commit }`: taken once
   its setting can no longer be picked. Until then nothing else is played.
5. `POST /tasks/<id>/drop { by, why }` closes it as not done.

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
starts (`"1112,1147"`), with a Warrior `mind`, his `skills`, the `party`'s Commander and a `tree` where
wanted; `places: true` keeps each decision's places beside a body lying, the ways there and how each body
lies. A run still fighting after 180 s is incomplete. `single`, `cover` and `arena` are controls and are
never counted with the clears. Versions are compared on the same starts, start by start.

**Several changes are read from one set** with `changes: [{ name, mind?, skills?, party? }]`, each what it sets
of the `mind`, `skills` or `party` the request gives whole. Each is on in half the starts and balanced against the others, by a
start's place in the set, so each is read from all of them: eight cost what one does. The log ends with each change's wins, time to
clear (180 s where not won), falls and wins with no gap over 10 s between damage, with it and without, and the 95 in 100 interval
of the difference. Two that set the
same thing are refused. **What it does not tell**: a change is read averaged over the others being on or off, so one that helps
only beside another shows weakly. Those that win are played together once, against today's.

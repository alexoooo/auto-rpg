# Developing a skill

How a skill is made and judged. What each approach has done and found is in
[the approaches](../approaches.md), how a learned part is trained in [training](training.md), and
the requests the hub takes in [the hub](../reference/hub.md).

## The procedure

**What was asked for comes first.** A task opens with its requirements, in the words of whoever asked, and is done only when each is shown
met in the game. Where a plan conflicts with them, stop and say so before going on. What is not met is the first line of every report.

1. **Author** the movement. 2. **Look** at it. 3. **Make it work some of the time**, by hand.
4. **Tune** only its timings and gains. 5. **Install and confirm** it.

A step that fails goes back to step 1. The work is a task of the hub, which gives each next step
(`GET /tasks`), plays what has to be played and says how each change did; whoever works the task
decides what to keep.

### 1. Author the movement

- **From how a person does the motion**, in code, as stages and settings, with the simplest
  controller that can make it: timed pushes or paths over a posture, a gait, a footing.
- **A stage begins when the body is ready for it**, read from the body (the trunk turned, the hand
  back, the foot bearing), never on a clock. Time is only the limit at which it gives up, and it
  then ends saying so.
- **A skill says where it leaves its body** (`AsSkill.ends`, `src/parts/parts.ts`).
- **Everything a fighter selects is a skill**: a step and a strike are each one, met by the Mind and the Move. An Option is one skill
  used one way.
- **No body is named in control code.** A body's own way of doing a skill is a variation
  (`Part.variations`), its settings a record per body, and per item where it is thrown with one (`SkillRecord`).
- **A weapon's strike is trained in the back hand first, then in the front**, each a record of its own (`research/skills/skill-records.mjs`,
  `--hand`). A hand with no record for its place does not throw it, and says so.
- **Tuned to its own body, it works on any opponent it can reach**, read as sensed. Where the
  opponent is out of its reach it is not offered.
- **What the body can do is found first**, its muscles pushed flat out. A body that cannot do the
  motion is changed before a controller is built on it.

### 2. Look at it

- `npm run look -- <body> <skill/variation>`, run by the hub, plays it on its drill and draws strips
  at each change of stage, each moment from the side and under it from above. Someone who did not make the change reads them against how a person does
  the motion.
- **A look names what departs from what was asked for.** Each such fault is mended before fights are paid for.
- **Nothing plays it in a fight or prices it before a look says yes**: someone who did not make it, given its strips and the requirements word
  for word, says that it looks like what was asked for. The yes is for the skill's code and settings exactly as they stand; a change to them is looked at again.
  Fights say whether a skill wins, never whether it is the skill that was asked for.
- **A no is about what was asked for, and nothing else.** It names the requirement that is not there. Any other fault, such as a stance that is as bad
  without the skill, is written beside it, holds nothing back and is mended as work of its own.
- **On a no it is mended on its drill** and, a strike, on its throws (`POST /throws`), which wait on a verdict and not on a yes.
- **Strips do not show everything.** What they cannot, such as a strike that follows a moving foe, is shown by pictures or a video taken in the
  game (`POST /tasks/<id>/met`), which whoever asked can judge in seconds. A changed motion is shown again.
- **A skill is not finished while what was asked for is not there**, or while it does far less in
  fights than its motion could and nobody knows why. Better than not having it is a low bar: a weak skill passes it.
- **A change is looked at beside what it changed**, neither named as the newer. A fault mended in a motion that is still bad leaves it bad,
  and still better: whether the motion is good is another question.
- **A search, a training run or a record needs a look at its code as it is now** (`requireLook`,
  `research/look-gate.mjs`).
- **See the striking point touch the target in a trace** before anything is tuned.

### 3. Make it work some of the time

- **It does what its drill asks on some trials, and ends where it says.** One that succeeds on none
  is not tuned: search and training on it stay flat.
- **It does more than what the Mind would run in its place**, the two read side by side. A strike
  that lands and takes less life than the one it replaces cannot win more.
- **Fights decide, not the drill.** A drill's count has not told how a change then did in fights.
  Each change is read first on the moments of fights where the skill first ran, then on whole fights,
  then in bouts, each dearer reading only where the cheaper one says it is worth it.
- **What a reading is to decide, and which answer does what, is said before it is played.**
- **A change that may not land is committed on main beside the form that stands**, a variation or a
  setting with its default unmoved.

### 4. Tune its timings and gains

- **Only timings and gains, never its shape**, and only once the authored motion is recognisably the
  motion. A motion broken at its root is mended by hand.
- **A search scores on what the skill is for.** No strike is searched on its drill. The searches
  there are: `SEARCHES` (`research/skills/skill-search.mjs`).
- **A result is the best on the worse of its rates**, 120 and 480 Hz (`cmaSearch`), and is looked at
  again before it is written.
- **A learned actor over it** where fixed timings are too narrow: [training](training.md).

### 5. Install and confirm

- **Its runs are the hub's** (`INSTALL`, `hub/recipe.mjs`), and the task closes done once its look says yes, each requirement is shown met, each run has run
  and its finish is met: its fighters, holding the skill, win more than the same fighters without it
  against the same opponents.
- **Its record and its predictor are installed in one change**, since the game prices a skill by its
  predictor.
- **Register it** (a strike in `STRIKES`, any other in `OPTION_KINDS`): a Mind naming no Options fights by every registered one.

## Every step

### A skill's value

- **What the skill gains in play, in the game's terms**: the time an order takes, the life a blow
  takes and costs, the life a guard keeps, read paired against the version before.
- **One graded score a trial**, a search's objective and a training reward alike (`searchScore`,
  `research/drill-trials.mjs`).
- **Read physical facts** (contact, speed, energy, path, falls), never an executor's phase labels.
- **A blow's worth is the mass behind it**: speed or touch alone rewards nudges.
- **A change to the body, its contacts, the engine, the rate or the command delay voids** the
  schedules, records, actors and predictors made before it.

### Research scores on its drill

- A search or a training run plays its drill's training twin at 120 Hz. The cells' own cases are held
  out and played once, at 120 and 480 Hz, before a record is kept. One that fails at 480 Hz depends on
  the rate: find what differs and mend that.
- Drills read no predictor and search no tree.

### Comparing figures

- **The same scenarios, bodies, physics, assists and scoring**, on the game's engine, rate and
  command delay, and never one seed. A figure from another commit is read again.
- **One set of bouts is one draw.** Moving a setting by a hair moves its result by more than the set's
  own error says, so a set that decides is read against several plays (`POST /lapses` with `beside`).
- **A setting is confirmed on starts that did not choose it.**
- **A fault is sized in the stored bouts before a mend is built for it** (`POST /sizes`).
- **A fall in a fight is traced before the foe is blamed for it.**

## Training

[Its own document](training.md).

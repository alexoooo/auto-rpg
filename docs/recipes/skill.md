# Developing a skill

How a skill is made, every time: one procedure, the rules that bind each step, and the rules every
reading and training run follows. What each approach has done and found is in
[the approaches](../approaches.md); [the table](../reference/the-table.md) is how a skill is read.
Where the owner asks for something else, the owner's words decide.

## The procedure

The owner, 2026-11-25: "our standard approach is to make the movement using authored code, to make
it work some of the time, and then to ttune that with machine learning"; "i want *you* to develop
the skills, not me". The push kick was searched for days with no one looking at it, and its frames
showed a body flinging itself back.

1. **Author** the movement. 2. **Look** at it. 3. **Make it work some of the time**, by hand.
4. **Tune** only its timings and gains. 5. **Install and confirm** it.

Each step's output is the next step's input. A step that fails goes back to step 1, never on.

**One skill in work at a time, and none begun without the owner's yes**, nor a new version of one (the owner, 2026-12-23: "Normally
developing just one skill can take a week (to get it to really work well)").

### 1. Author the movement

- **From how a person does the motion**, in code, as stages and settings. Name the mechanism that
  makes it (foot placement from balance for a start or a stop, timed pushes or paths for a blow)
  and check it against [the approaches](../approaches.md).
- **A recording is inspiration, never played back** (the owner, 2026-12-16: "the only thing we can gain
  from a recording is inspiration for how to do something"): the motion is code that reads the body's state.
- **The simplest controller that can make it**: a schedule of timed pushes or timed paths over a
  posture, a gait, a footing (the stomp, `41c828d4`; the front kick, `42b7a9aac`).
- **No stage starts on a clock** (the owner, 2026-12-21: "throwing on a timer sounds broken"). A
  stage begins when the body is ready for it, read from the body: the trunk turned, the hand back,
  the foot bearing. Time is only the limit at which it gives up, and it then ends saying so, never
  as completed. A timed push or path runs inside one stage, from the state that began it. A clock
  tuned from a ready stance fails from any other: the straight punch throws its arm 0.14 s into its
  turn, and straight after the other hand, its trunk still turned away, 49% never touch the foe
  against 20% of fresh ones. So a strike's fights are read apart for strikes begun fresh and
  straight after another.
- **A skill says where it leaves its body** (`AsSkill.ends`, `src/parts/parts.ts`): standing, or
  the ground position a skill done on the ground ends in (`1f0b04d3e`).
- **A step and a strike are each a skill**, met by the Mind and the Move, never a strike made again
  for each step (the owner: "step back, step forward, punch, sword").
- **One act an Option**: one skill used one way, as the item is really used. No Option switches
  acts by a setting. One Mind runs every body, everything it does an Option, with no special case.
- **No body is named in control code.** A character's own logic is a variation of the skill it
  holds (`Part.variations`, [the architecture](../architecture.md)). A variation's settings are a
  record per body holding only what it reads (`SkillRecord`, `96a34f45e`); never a controller per
  loadout. A change to one variation moves only the fingerprint cases that run it (`--variation`).
- **Tuned to its own body, it works on any opponent it can reach** (the owner, 2026-12-04: "it's
  fine if skills are fine-tuned to one body, but they should work against any opponent that they
  could work against"). It reads the opponent as sensed, never as a named body, and nothing is fitted
  per striker and target. Where the opponent is in reach, it is thrown and connects; where it is
  not (a rat too low for a punch), it is not offered. A drill samples its target bodies, one to
  each starting place, never every strike against every body ([the
  table](../reference/the-table.md)).
- **Where a skill asks the body at its limit, find what the body can do first**: its channels
  pushed flat out, a scale and never a gate. A body that cannot is changed here (a tuned
  `SOURCES` entry), never after a controller is built on it.
- **A form term allows the mechanism its figure needs** (a club's whip, a run's flight).

### 2. Look at it

- **`npm run look -- <body> <skill/variation>`** plays it on its drill and draws strips at each
  change of stage in `research/looks/<body>/<variation>/<code>/`. Read them against how a person
  does the motion and write `verdict.md` beside them; the hub keeps the verdict as a fact of its
  record. Nothing of a look is committed: the command redraws the strips and what it counted.
- **A skill is developed on its fights, and on their first runs before them.** Its curriculum
  (the task's `curriculum`) is its cell, its first runs in fights and its fights, cheapest first.
  Its cell is what its look plays and draws: its strips are how the motion is seen, and its
  count is shown and decides nothing. A strike's drill told none of its changes the way its
  fights then did (the head punch's cell and the five harder rungs a look then climbed past it,
  over 31 changes; the low kick's over 12), so a look plays no rung past its cell and no change
  is judged on a count. A probe to a level before its fights (`POST /tasks/<id>/probe { "by",
  "to": <level> }`) reads no fights: minutes. To its cell it is its look alone, each trial set
  beside its baseline's. A change is tried on its first runs, and read whole only once they say it is worth
  its fights.
  The level before its fights is their own moments ("its first runs in fights", `FIRST_RUNS`): a
  probe to it plays, on the tree as it stands, each fork of the baseline's fights in which the
  Mind ran the skill, no further than a second past the baseline's first run of it (`fork-bank.mjs
  --moments`, `SPAN`), and sets what its side dealt less what it took over that second beside
  the baseline's, fork by fork. The window is the baseline's, so a change to when the Mind takes the skill is
  read too, over the moments the baseline chose (the fact's `moments.same`: the forks the tree
  came to that run in by the baseline's own picks); what the skill brings where the tree runs it
  and the baseline did not is read by its fights. Given a design (`{ design: [[place, low,
  high], ...] }`, each a place in the skill's Option: `skill.tuning.<setting>`, `aim.<setting>`),
  each moment is played with every setting named at its low or its high, the points a balanced
  design's (`designOf`, `hub/design.mjs`; `fork-bank.mjs --points`), and what each setting's
  high is worth over its low is read from the one playing (`moments.design`, `effectsOf`): a
  moment's value is nearly its own draw whatever is changed, so twenty settings are read in the
  minutes one took, each at twice the error one probed alone is read at. The same design asked
  again on the same code draws each moment's point anew and is read with its earlier playings as
  one (`playings`): four playings read every setting at the error of one probed alone. One that reads past twice its
  error among many is read again before it is believed. Of the runs begun at the baseline's moment its
  fact says too where they landed beside the baseline's (`moments.landed`, `landedOf`): the
  life a run's limb dealt and its side took, and the place most of it went, which tells a change
  of aim well inside the error of a moment's value; and, of the runs on nothing and on the places
  most were on, the limb's nearest pass to the foe's head over the run (`near`, `passOf`, kept by
  the fork as its `passes`): how far off it, and short of it, past it, wide, high or low, which a
  run that touched nothing leaves no blow to say.
  Fights decide, and each cheaper reading is held to them: over every change measured, the
  task's page says how often its cell and its first runs told the change the way its fights then
  did, told it the other way, or told nothing where the fights did (`foretold`,
  `src/app/hub/skill-task.ts`; a reading tells a change where it moved past twice its error). A
  reading is one to try changes on only as far as it agrees.
  A look keeps each trial's value by its name (`each` in `look.json`), and the hub sets a change's
  look beside its baseline's trial by trial, a probe's too (`drillSaid`, `hub/skill.mjs`; the
  fact's `drill`): the mean change of a trial's value and its error, as its fights
  are read state by state. A count of trials passed tells two codes apart by whole trials of 32.
  One level of it is of the fights themselves (`FIRST_RUNS`, `firstRunsOf`,
  `research/skills/fight-runs.mjs`): each moment of a real fight where the baseline's Mind first
  ran the skill, the same state under the same nudge under both codes, what its side dealt less
  what it took in the second after it. It costs no play, being of forks its fights played, and is held
  to the fights as every level is: over the head punch's saved forks it read the arm that won, the
  training that did nothing and an earlier gain as the whole reading did, from the 36% of forks
  the punch ran in. Where that holds, those moments alone are the drill that reflects fights.
- **Judged by one that did not make it**: the hub refuses a verdict by anyone who has changed the
  task's skill; a fresh agent is given only the strips and how a person does the motion. Every
  verdict on the head punch was its own agent's on its own work, and every one was yes.
- **No search, training run, record or predictor written without a look at its code as it is
  now** (`requireLook`, `research/look-gate.mjs`, `1f0b04d3e`), and, for a search scored on its
  drill or a training on it, its count (`look.json`) at least one trial its drill passes (its
  evaluation's own success: a travel case met, a rise done), works some of the time measured. A
  skill whose record holds a learned actor is looked at alone, its actor off, so both read its
  authored part. None passed sends it to step 3.
- **A look is read to find what to mend, and its no holds nothing back.** The owner, 2026-12-07:
  "re looking at the image strips, the primary purpose is to fix problems. if something doesn't
  look quite as good, but it works objectively better, than i don't mind keeping it -- it's just
  that most of the time, motions that look very unlike a human tend to also perform poorly.";
  and, asked whether a no should still hold back a search, a training or an install: "yes, a
  "no" shouldn't block those either". So each fault a looker names is worked as a change of its
  own and read on its fights' first runs (the head punch's dropping rear hand, mended, read
  +0.0047 ± 0.0019 there), and what measures better is kept whatever its look says: the head
  punch won 65.4% of 1760 mirror bouts on a look a fresh looker said no to.
- **A drill's count gates only what works on that drill**: how many of its drill's scripted
  trials pass told none of the head punch's 31 changes or the low kick's 12 as their fights then
  did (`foretold`, `src/app/hub/skill-task.ts`), so no write of a record and no fit of a predictor
  waits on a count, nor on what its look's verdict says; a strike's fights say what it brings. An
  install of a learned actor still sets its authored part alone beside it on the drill's trials
  (`installShares`): the one reading that plays both over the same trials.
- **Looked at again before it is called better.**
- **See the striking point touch the target in a trace** before anything is tuned: the rat's
  incisors sat inside its skull capsule and every bite closed on nothing (`INCISORS_CLEAR`).

### 3. Make it work some of the time

By hand, on its drill, read by its score ([a skill's value](#a-skills-value)):

- **Where it is made to work, it does more than what the Mind would run in its place**, read before
  anything else is read of it and again whenever a reading says "no difference": the two side by
  side on the same code, in its best case (a strike's life and energy a landed blow, a look's
  `trades` and `hits`; in fights, what a run of each deals where its limb first lands on its mark,
  `runsText`). A count of landings says it touches, not that it is worth running. The head punch
  landed 28 of 32 on its pad, was trained for three hours and had some thirty changes read in
  fights, none of which moved, while a clean hit of it on the head dealt 0.089 of a bar against
  the trunk punch's 0.133 on the trunk, at 7.9 J, under a rule that doubles a blow on the head
  (the owner, 2026-12-06: "if it doesn't work at all, I'm not surprised that it doesn't win
  fights"). One that does less is developed on that figure first: a search, a training and a
  fight reading of it can only say "no difference".
- **It lands, or reaches what its drill asks, on some trials, and ends where it says** (`AsSkill.ends`).
  A trial that ends elsewhere scores no better than doing nothing (`searchScore`).
- **Show the reader scoring the visible failure low**, for a physical reason.
- **A try is a probe**: the hub looks at the working tree as it stands (`POST /tasks/<id>/probe`),
  judging nothing, so a try is seen before it is committed, its look kept apart from the looks that
  stand (`probeDir`, `hub/skill.mjs`; a look's folder is named by its skill's own code, and a try of
  code outside it would be played over the look that stands). A change committed exactly as probed is
  measured by that probe's fight reading where it read one, and a commit of nothing a look reads (a document, a test, the hub) is not
  looked at (`codeKey`, `hub/code.mjs`). A reading in fights is of committed code (a bank is of
  one commit, and each fork names the game it was forked on), so a probe reads fights only where
  nothing of the game is left uncommitted (`fightReader`): a try is read in fights by committing
  it, and one that reads worse is reverted. A code measured before is not measured again
  (`lookedAt`), so the revert costs no measure. The hub has one code for every task, so a file
  left changed in its checkout stops every measure (`unclean`, `hub/skill.mjs`): work beside the
  tasks is edited in a worktree while a hub runs, and lands when no task is being measured.
- **The primary screen first**: one fixture, one hand, one loadout, one rate. The rest is step 5.
- **A test asks only what the skill offers**: the marks, limbs and loadouts its Option offers
  (`caseFaults`, `strikesBy`). Orders it does not take read as a missing skill (`9dd4c338`,
  `0b866060`, `046bb933`).
- **Its drill is at a target that lets it happen**, as a punch on a pad: whether it does the motion.
- **Each change is read in fights too, as it is made** (`fightReader`, `hub/fights.mjs`), on and
  against its task's panel: the era's frontier's strongest fighters as the task opened (`strongest`,
  `src/app/hub/ratings.ts`, `ERA`, as many as `PANEL_SIZE`), written on its opening fact and the same
  until it closes, unless the owner has it drawn again (`POST /tasks/<id>/panel`, by the owner
  alone: its code is measured again against it, its trial and finish run again). Each draw requires
  the Arena to accept the fighter and the fight bank to play it, by a preset's name or whole
  (`entrantOf`, `src/app/hub/facts.ts`). A retired
  configuration keeps its rating and its place on any panel already drawn. The frontier,
  because its fighters differ in kind: the highest-rated of every fighter were six of one Mind a
  setting apart, two of them the same fights, and the head punch was read in its own mirror. Where
  it holds fewer than a panel, the frontier of the fighters left is drawn from too. Its
  strongest, because the frontier always holds its cheapest fighter, a body lying limp. One whose
  Mind never attacks (`passive`) is on no panel, nor is one the owner has said does not fight back
  (a `limp` fact, said with a redraw: `limp`, its fighters). A fighter holding a variation being developed, one whose
  task has not closed done, is that task's reading and is not rated (`developing`), so a skill is
  developed against the fighters there were before it and its holders join the ratings once it
  works. One the body's own character holds is rated: its holder is read as it is, against itself
  without the variation (`subjectsOf`, `hub/fights.mjs`). The head punch's first task rated the fighters its finishes gave the punch to, and four
  of them stood highest. Its opponents were drawn from the frontier at each reading, and they
  changed under it three times.
  The strongest of its body, without the skill, is read against each of the others, each matchup
  banked once (those not banked whole, all at once on the machine's lanes) and its banks forked at `FIGHT_GATE` states where the skill is on offer, drawn in
  the same order for every code, each matchup its share of what those before it did not fork (against a
  body that falls limp the head punch was on offer at none of 100 states, half a reading's budget
  gone to it): the
  fight for 6 s (`FIGHT_HORIZON`: a walk to its window and the blow after it) by the Mind holding the skill against by the Mind not holding it, each deciding as
  it always does, both starting cold, under the same 4 nudges (`fork-bank.mjs --horizon`,
  `research/skills/fight-reading.mjs`): how far ahead the bar is each way, the gap, the share of
  states where holding it changed the fight and changed it for the better, and how a change moved
  it from its baseline, state by state. And why, so a change is read from where the skill loses and
  not guessed: how often holding it took it up and ran it, the gap where it did and where it did
  not, the life dealt and taken more for holding it, and the places struck whose life moved most
  (`whyText`, each fork's wounds, `rollout`'s `blows`). And what each run of it traded, beside the
  runs the Mind makes in its place (`runsOf`, `research/skills/fight-runs.mjs`): what its limb
  dealt and its side took in the second from its pick (`SPAN`), and where the limb first struck.
  The gap is over whole forks and a skill run once in a third of them moves it little; its runs
  say whether the skill is a better run than the one it replaces, the bar it has to clear.
  That is the rating's question, a state at a time.
  Most of a reading's error is between its nudges, not its states (the head punch's: 60 to 100% of
  it), so more states and not more nudges make it finer. What it
  replaced read less: a fork held to its Option's end reads a walk to the skill's window and not the
  blow after it (710 of the head punch's first 718 forks were such walks); a Mind forced to the
  skill's Option says nothing of whether the Mind is right to take it where it does (it took the
  head punch's own at 48 of 85 states); and the state's own pick is no comparison, a cold Mind
  seldom having on offer the walk a warm one took (173 of the head punch's 400). A change is judged
  on it first (`judge`): worse or better there by more than twice its error, and, where it does
  not tell, on its first runs the same way, never on its drill's counts; the hub says so, against the code it changed and against the task's best, and the
  agent decides what to keep (the owner, 2026-12-05: "shouldn't it be up to the developing agent if
  it should be reverted or otherwise modified?"): a hub that reverted on the drill when fights could
  not tell cut a change off at its first step. A commit no one reported as a change is judged as
  one (`moved`). The hub stops no task for its changes (the owner, 2026-12-05: "why would we want
  to stop it if the goal is to finish it?"): it stopped one after 5 changes in a row short of its
  best, or 30 in all, which no one had asked for. A skill's
  change touches nothing that measures or judges it (`REFEREE`, `hub/recipe.mjs`): a defect there is
  reported on the task (`report`), since a session that changes its referee judges itself (the head
  punch's changed the punch five times and the hub and its reading more than forty). And a skill is trialled
  and installed only once it shows the skill helps (`notWinning`); its tuning (step 4) waits on neither. Every reading is whole:
  about `FIGHT_GATE` states and none past them (`fork-bank.mjs --total`), so a code's gate decides
  once and is not read again until it passes, and a change is set beside its baseline at the
  states both read, to about ±0.002 at the head punch's spread and the gap itself to about
  ±0.003, an hour of forks a change to the game (each fact's `seconds` says what it took; a
  change to what only measures it reads the same forks again).
  The head punch was tuned and run through every install run, hours of
  them, on a reading of +0.006 ± 0.008 against the fighters its rate plays, the Mind taking it at
  95% of the states it was on offer and doing better for it at 53%. Whether it fights better in
  bouts is its trial (below) and its finish (step 5). The head punch reached install,
  20 of 32 on its pad, with no reading of what it did against a foe: whether a skill works is read
  through its development, not once at its end. Read in its body's Warrior's mirror alone, it
  read +0.026 ± 0.008 through its install, and its rate then found it drew where the same Warrior
  without it beat a body that falls limp (`f54a20aa`): a reading is of the opponents it is read
  against, so it is read against the rate's, each apart.
- **Check a strike's offers on the same movement** (`POST /opportunities`).
  Give the hub the entrants, variation and limb, the earlier variation as
  `compare`, and a count. Reuse the returned bank for both limbs. `develop`
  and `confirm` keep whole bouts apart. Count offers that wounded and did
  not, declines that would have wounded and those that would not, and the
  life missed. Forcing the motion reveals a missed opportunity. Its trade
  against the action normally chosen, and the separate trade on free first
  picks, help explain a result. Neither answers whether equipping it wins.
  To see a rare opening more often, use `POST /lapses` with an opponent's
  relevant skills changed. Count how often the opening arises, and keep
  these results apart from the unchanged panel.
- **Read repeat hits in one opening** with `GET /tasks/<id>/repeats?fighter=<holder>&against=<foe>&stage=extend`.
  Use the strike's own drive stage. The hub reads the latest clean main
  `/lapses` bouts, optionally at `commit` and at comma-separated `gaps`,
  both sides of each gap. It counts the first wound by the striking limb
  once per action, including a blow still running at the bell. Read how
  often a standing fighter hits twice while the opponent lies down, the
  delay and how often the first hit ends the bout. A rise under 1.5 s
  stays in the same spell. Give `within` in seconds to count quick pairs
  and `minimum` for a required number of such openings. Without openings
  there is no verdict. This check is separate from the paired finish.
- **A task's variation takes the place of the fighter's own of its skill**, as an entrant's
  `+skill/variation` does (`withVariations`; `subjectsOf`, `hub/fights.mjs`; `fork-bank.mjs
  --skill`): a balance or a run's way of starting is read in place of the one the Warrior holds, a
  strike of a skill it does not hold is added. A variation that makes no Option of the Mind (a
  balance, under every walk and blow: `optionless`) is read in fights at every state, not where it
  is on offer, and its install asks none of the runs that price its own Option (`own`,
  `installOf`, `hub/recipe.mjs`). Its look draws each trial whole, as a gait's (`research/look.mjs`).
  The owner, 2026-12-08: "100% of skill and Mind dvelopment work must be done via the hub
  workflows."
- **Then its mirror** (`MIRROR`, `hub/recipe.mjs`; `POST /tasks/<id>/run { by, run: "mirror" }`),
  the first reading in whole bouts: its panel's strongest fighter holding the skill against itself
  without it, the two in one bout, from both sides at many gaps spread over the league's
  (`hub/finish.mjs`'s `mirror`). A bout's score is read against a half, ±0.5 a bout where a pair
  of the finish's is ±0.77 and costs two bouts: its 220 bouts see a gain of 0.07 a bout in the
  minutes a trial sees 0.15 in, and `{ bouts: <an even count> }` asks more for a smaller error
  (0.5 over the root of its bouts). Each reading is set beside its mirror before on another code,
  so a change's gain in bouts is read here first. It is met unless under a half by more than
  twice its error, and its bouts are its fact's, no fighter's of the record. It reads the skill
  against its own fighter, which the finish does not: it is held to the trial and the finish, not
  run in their place. It, the trial and the finish say beside who won how the holders and their
  bases carried themselves (`carriage`, `carriageOf`, `hub/lapses.mjs`): falls, those with
  nothing touching, stubs, seconds backward and changes of pick, a bout with its error. They
  judge nothing, but where the owner has set a task's trade.
- **Where the feet go, in drills and bouts alike** (`FeetReader`, `src/evaluation/feet.ts`): each
  look's trials and each bout's lapses read the same landings and stubs (`STUB`), how far from its
  step's aim each of balance's own steps landed, each swing's lift at its middle, each start from a
  stand (the seconds and landings to the pace asked; one whose walk is withdrawn first is none) and
  each stop (the landings, distance and twist off its heading to standing), and the seconds gone
  backward while asked forward. A swing's lift is its sole's lowest corner's over the ground, the
  height that drags, beside its middle's, the height a step asks: a foot pitched heel down drags its
  heel with its middle centimetres up. A look keeps
  them by trial and over its trials (`feet` in `look.json`); a change's are set beside its
  baseline's trial by trial (the fact's `footing`). A task opened with `feet: [<reading>, ...]`
  (`SkillTask.feet`) is judged on them and its fights both (`judge`): worse where its fights read
  worse by twice their error, or its falls or a reading named moved the worse way past their error
  times the bar for that many readings (`beyondOf`, Šidák: 2 for one, 2.53 for four), so a change
  that does nothing is called no more often than one reading is at twice its error; better where
  none did and a reading named moved the better way so. Its cell, the drill it is judged on, is any of
  the table's.
- **A fault its drills do not show is drilled from its bouts' own moments** (`POST /moments`,
  `POST /drills`, `GET /moments`, `hub/drills.mjs`; `MOMENT_KINDS`, `src/evaluation/feet.ts`). The
  hub plays a fighter's bouts, keeps the save a lead before each of balance's own steps of a named
  kind (a landing that leaves the capture point outside its sole, a catch that does) or 3 s before
  each fall with nothing touching, and plays each on for 4 s on the working tree: 545 moments of
  1,200 bouts, 224 s a drill. A change to what a Mind or a skill remembers loads those saves'
  Minds fresh, so a drill refuses the set and it is kept again.
- **A drill of moments credits a change only beside the null nudged where the change first parts
  from the replay** (`parted`). Play from a save scatters at any difference a second on: nudged
  by 1 mm/s as the save loads, the unchanged code fell in 0.17 of the moments whose exact replay
  fell in 0.63. A mend read beside the null nudged at its step's lift took 0.157 ± 0.037 falls off
  a moment, beside the null nudged where it parted none, and in bouts it fell two and a half times
  as often. A change that acts before the kept step is read in bouts, by its rate a step.
- **When a fault is decided is read before it is mended** (`decided`): for each kept fall, the
  longest lead from which half its nudged plays still come to the same fall. The man's falls with
  nothing touching were settled 0.75 to 2 s before the ground, most before the catch a mend had
  been aimed at.
- **A drill stands in for bouts on stubs, not on falls.** Three changes read better on a drill
  and worse in bouts (a step led to the side the body went; a catch brought to its place; a stop
  braked at the stride's rate), and one read better on a start and walked him into the first blow.
  Each change the hub keeps on a drill is read in bouts before the next builds on it: 1,200 of
  them (`POST /lapses { starts: 600 }`), paired bout by bout with the reading before, tell 0.02 a
  bout; the first blow and how each side closed are read beside the score.
- **A form that may not land is committed on main beside the form that stands**, a variation or a
  setting with its default unmoved, and read in bouts there. A worktree (`POST /lapses { tree }`)
  plays only a commit of main's, unchanged (`treeRefusal`, `hub/code.mjs`): an earlier commit
  read beside main's, never a change kept off main.
- **A balance variation's bouts are believed on its own walk envelope, run envelope and stops**
  (its task's install runs `envelope`, `run-envelope` and `stops`; the assets are read by the
  variation a body holds, `src/skills/locomotion/shared/measured.ts`). The walk clips each ask to
  them and the Mind prices travel by them, and they ask paces no drill does: `balance/feet`'s cap
  ahead and its falls walking back were first seen there, on the day it was to land. A walk
  variation's are its own envelope and stops, its task's `envelope` and `stops` walking it on its
  body's own balance; a body holding that walk alone reads them, and the balance's own where none
  was measured.
- **An installed balance on another humanoid** can use those same three install runs through
  `POST /measures`. Give `by`, `body`, the variation in `balance`, `write: true` and
  `fits: ["envelope", "run-envelope", "stops"]`. The trials are kept beside the returned log.
  Read the speeds and stopping distances before comparing the two configurations in `/lapses`.
- **A reading is opened with its bar named and ends at it**: what it is to decide and which answer
  does what, said before it is played.
- **A trade: what a skill may cost in fights for how it moves** (`Trade`, `src/app/hub/facts.ts`;
  `POST /tasks/<id>/trade { by: "owner", cost, note }`). Its fight gate asks only that it fight no
  worse; its mirror and trial, that it lose no more than `cost` a bout by more than twice its
  error; and its finish, that too, and that its holders fall with nothing touching and stub less
  than their bases, each past twice the error of the difference, and that a look of the code as it
  stands says it looks like the motion. The owner, 2026-12-08, for the walk's tasks: a loss of at
  most one bout in twenty (0.05).
- **What its bodies hold beside it on its cell** (`Held`, `src/app/hub/facts.ts`; `POST
  /tasks/<id>/with { by, with: ["skill/variation", ...], note }`, by whoever holds it): a balance
  read on a walk its variation does not name, as balance owns the posture and the walk its
  steps and arms. Its looks play with them (`npm run look -- ... --with`) and its code is measured
  again; its fighters hold its variation alone, so its fights stand.
- **Then its trial** (`TRIAL`, `hub/recipe.mjs`; `POST /tasks/<id>/run { by, run: "trial" }`): the
  finish (step 5) on its panel's strongest fighter alone, the one its fights are read from, one of
  the finish's pairs, about 20 minutes, met unless it fights worse there by more than twice its
  error (`notWorse`): its 110 pairs see no gain under 0.15 a bout, so its fights' reading says whether
  it helps, and its bouts whether that holds. The skill is installed only once it is met. Its fight reading is a fork's 3 s, at one fighter; the finish is
  whole bouts, and the one reading taken before a finish (+0.026 ± 0.008, in the mirror alone) was
  followed by +0 ± 0.095 a bout. The finish plays its pair again only where the game moved since.
- **One that succeeds on none is not tuned**: search and training on it stay flat (the sword
  thrust, `7cd65504`, `39588333`, `d70fdeeb`; the Rogue's club, `e0bbce4a`; the Skeleton's punch,
  `8ed9abf4`).

### 4. Tune its timings and gains

- **Only once its authored motion is the motion, however rough.** The owner: "the authored motion
  should work to some degree and look somewhat ok before we start doing the tuning and learned
  controller". The hub's `tune` refuses until three hold of the code as it stands, its learned
  actor off: it passes a trial of its cell; a fresh look says it looks like the motion or, where
  not, that however rough it is recognisably the motion (a verdict's `motion`); and where its cell
  is a walk or a run, each reading of its shape is within a person's (`shape` in its `look.json`,
  read against `SHAPES`, `src/evaluation/shapes.ts`: time in flight and on both feet, the trunk's
  lean, how far ahead a foot lands, the stance knee's bend, the arms' swing against the legs).
  Until then each change is by hand and read against those numbers: a motion broken at its root
  is mended, never searched.
- **Only timings and gains, never its shape.**
- **A search scores on what its skill is for, and no strike is searched on its drill.** The
  searches there are (`SEARCHES`) are the ways up, scored on the seconds a rise takes, and balance's
  run on the dash, scored on its seconds to 4 m/s and to still again, its falls first. A
  strike's drill told none of its changes the way its fights then did (the head punch's cell and
  every harder rung over 31 changes, the low kick's over 12: each task's `foretold`), so a
  search ranking candidates on it ranks them on nothing its fights reward. A strike's search
  scored on its first runs in fights is not built yet (a cheaper proxy for full fights, its text in
  Git at `4e46d66ae`). A variation with no
  search has no tune stage on its task, and is installed with none.
- **A search is CMA-ES on its drill's twin** (`cmaSearch`; a record's settings by
  `research/skills/skill-search.mjs`, `SEARCHES`), ranking its candidates as its confirmation
  keeps a best: by the score where a candidate loses no more trials than the start, the fewer lost
  first where it loses more. Ranked by the score alone, a search climbed by landing more while
  falling more, toward a best the confirmation refuses; ranked by falls first, it would climb
  toward not kicking. Hand-picked variants are not a search. Given no
  clock or count, it runs to its plateau (`--patience 30`).
- **The hub ends it on its readings** (`STALL`, `hub/recipe.mjs`): its first prices it (`priced`,
  on the task), and it is ended once 12 generations have not raised the score its result is
  judged on (its checked best on the worse of its rates) past the start's, or once its budget is
  spent (4 h, or the tune's `hours`); what it has is then confirmed as at a plateau. A variation's
  searches are `SEARCHES`' names for it in the order they run, its own and then each named under
  it (`<variation>/<which>`), each a tune of its own (`POST /tasks/<id>/tune { by, search }`). The head
  punch's search ran 14 generations, 7.5 h, to a best of 0.117 against its start's 0.067 at 120 Hz
  that scored 0.027 against 0.045 at 480 Hz; its confirmation kept the record.
- **Its result is the best it keeps on the worse of its rates**: each best that rises is read at
  the confirmation's finer rate as it goes and at the end, and the search returns the checked best
  whose worse reading ranks best (`cmaSearch`'s `kept`). The front kick's search went on rising at
  120 Hz while it fell at 480 Hz (0.217 and 0.135 at its 18th generation, 0.255 and 0.104 at its
  29th); a search that returned its last best would lose the peak its confirmation keeps.
- **Its best is looked at again before it is written** (`npm run look -- <body> <variation>
  --tuning <its settings>`; `--write` refuses without that look). A best whose strips are byte
  for byte those of the look that stands is judged as that look was, and no looker is asked
  (`carryLook`, `hub/skill.mjs`), and so is the look of any code measured (`carryKept`): a verdict
  is of what was shown, and the one standing where those frames were first judged stands for every
  look that shows them, a no as a yes, until the frames change.
- **It ends better** (installed), **flat** (the record kept: this search stopped finding gains,
  never "nothing better exists") **or unfinished** (copied to `research/runs/<skill>-search/` with
  a README and resumed by `--resume`). Its report says which.
- **A run whose readings already answer it is stopped at once**: the owner, "My goal is fast
  development velocity, running things that can't work for no reason makes no sense".
- **A learned actor over it** where an open-loop schedule is too narrow (one lands within about 2 cm
  of its searched distance, `166c1e54`): one PPO actor correcting the controller, by
  [Training](#training) (the run, `1e4dd787`; the punch, `35b6998e`; the club, `4a2354fe`). It adds
  to the controller's pushes and asks its balance (`0b5af8eb`, `7d9ee206`), from scratch or this
  skill's own earlier actor (`d6154220`, `e0bbce4a`).
- **No tune waits on the skill's fight reading or its trial**: a search is how a movement that
  works some of the time is made to work, gated by its look alone (the look gate). The owner,
  2026-12-06:
  "I have zero opinion about how to get to a working skill. The hub only exists to facilitate the
  development of working skills. If anything is stopping you from developing a working skill,
  then you must delete it."

### 5. Install and confirm

- **Its runs are the hub's** (`INSTALL`, `hub/recipe.mjs`; `POST /tasks/<id>/run { by, run }`), once
  its search has ended or, where its variation has none, once its trial is met, and those that price it (`prices`: the bank, its forks, the predictor fitted, read and
  its brings) at any time it is looked at, its development too: a Mind prices a skill by what its
  forks did on the code they were forked on, so one fitted only at install prices a skill developed
  since as it was. In order: the fingerprint and inventory kept as its reference, the bank, its forks, the predictors fitted,
  read and priced, the table cells, its finish in the ratings (`rate`), then the fingerprint and
  inventory compared, in that order, each within the hub's budget; what a run writes comes back as
  a change, and the task closes only once each has run. An agent's shell is refused the research
  scripts that play the game (`.claude/settings.json`). The bullets below are what those runs are.
- **It closes on whether it fights better** (`rate`): each fighter of its panel on its body
  (`subjectsOf`, `hub/fights.mjs`), holding the skill, played against the panel's others, then the
  same fighter without it played against the same opponents on the same game, each bout set beside
  its base's at the same opponent, gap and side; met where they score better over all their pairs
  by more than twice the
  standard error of the mean difference (`pooled`). A bout's outcome is chaotic (42 of the head
  punch's 66 flipped between holder and base), a pair's difference ±0.77: one fighter's 66 pairs see
  no gain under 0.19 a bout, about 130 Elo, where a panel's 500 or so see 0.07, and asked of each
  fighter apart five fighters gave five chances to pass by luck. A bout is fixed by its recipe, so the same bouts are the comparison and
  a rematch would replay them; each fighter's own panel shared one to five opponents with its
  base's, games of older code among them (`64686079`). An opponent the task's fight reading found
  the skill never on offer against is left out, as are the pair themselves:
  a head punch has nothing to do with a body lying limp, and rated over every bout the head punch's
  best stood at 1086 under the record's 1103 for draws against one (`f54a20aa`), where against the
  rest it scored 0.58 a bout to its base's 0.35. Compute is read beside it; its holders are rated
  once it closes done. A skill
  task closed says met or not (`met`); its table cells may not hold it at all (the head punch's
  held only the trunk punch), so its fights are where it is read.
- **A larger finish** takes `starts` on the hub's `rate` run. Choose the
  number of starting gaps before playing. Both sides of each gap between
  the league's nearest and farthest count once, in place of the usual
  gaps. The run log keeps these bouts. The league keeps its usual ratings
  grid. Check the unequipped fighter on the current defaults as well when
  a fit changes a shared estimate. Both halves of a paired comparison use
  that estimate, so the comparison alone cannot show what the fit cost.
- **A bar the owner sets is its task's, read on its finish's bouts** (`Bar`,
  `src/app/hub/facts.ts`; `barOf`, `hub/finish.mjs`). A task opened with one (`bar: { against,
  within, share }`, its `note` the owner's words for it) asks that its fighters holding the skill
  beat that fighter of the record within so many seconds of the bout, in at least that share of
  their bouts against it. The bar's opponent is a fighter proposed in the ratings task like any
  other, one a panel could hold but for its place on the frontier (`barRefusal`), and has a place
  on the task's panel (`strongest`): each change is read in fights against it, and its trial and
  finish play it. It is fought and never read on, whatever its body (`subjectsOf`). The finish is met only where the bar is too; a trial reads
  it and is not held to it. An Arena bout drains every life from its first minute
  (`src/game/arena/ends/drain.ts`), so a win within 60 s is a knockout. The low kick's (the
  owner, 2026-12-05): "i want it to work well enough for the empty-handed warrior to defeat the
  empty-handed skeleton within 60s 75% of the time".
- **A limit on falls with nothing touching** can be set when opening a skill task. Give
  `maxUntouched` as the maximum mean per bout and the owner's words in `note`. The hub counts
  each fall with no touch in the preceding second across all bouts of the fighters holding the
  skill. The trial reports the count. The finish requires a reading for every bout and compares
  the unrounded mean with the limit. It also reports how many bouts had two or more such falls.
- **Judge a new way up on the whole rise**. Open the skill task with
  `rising: { control, isolated: true }` to fix the comparison before the first look.
  This needs no fighters on the frontier. On an open task for a registered way up on its
  own cell without other gates, the worker fixes the comparison with
  `POST /tasks/<id>/rises { by, control }`. Omit `control` for the old order or name the old
  technique to rank first. The candidate holds its variation and tries it ahead of that same
  order. The control omits it. To compare each ascent alone, set `isolated: true` with a named
  control on that first POST. Each side omits the other's skill and has only its own ascent,
  with no reposition option. This choice holds through confirmation.
  The task keeps the independent motion look and cell probes.
  The paired rises replace the decision forks, search and install runs.

  After committing the code, trace one to four named training falls with
  `POST /tasks/<id>/rises { by, trials: ["open 11.25", "bout 2.5/0.5"], seconds: 4, every: 0.05, strips: true }`.
  A trace plays only the candidate ascent, or with `paired: true` also the named control
  alone. It starts at the first fall and runs up to `seconds` after it (default 6), sampling
  every 0.1 s by default, or 0.05 s. The response's `trace.dir` holds `trace.json` and, when
  requested, numbered strips. Frame times are seconds from takeover. Positions and velocities
  use world axes, `over` is the centre's x and z relative to the support, `load` shares of body
  weight, `tilt` sole tilt cosines, `rotation` the pelvis quaternion (x, y, z, w), angles in
  radians. Traces need no motion verdict and never count as confirmation.

  For two fighters tangled on the ground, use
  `POST /tasks/<id>/entangled { by, fighter, against, gap, left, legs: true, after: 0, strips: true }`.
  Choose the two ids, starting gap and fighter's side (`left` is a boolean) from
  `GET /lapses/<fighter>`. The latest matching undithered main reading supplies the two
  configurations, optionally selected by `commit` prefix. The current code plays that start
  to the first push between the bodies with both down at or after `after` seconds.
  Use `legs: true` to require leg against leg, feet included. Both traces start at the same
  save, with the opponent still fighting and the rising side starting fresh on the named
  control or the candidate alone. The same `seconds`, `every` and `strips` apply.
  `GET /tasks/<id>/entangled` gives the latest summary or says no such contact occurred.
  The summary and trace rows give touches as fighter segment, opposing segment and impulse
  in N s. These traces are diagnostic only.

  For a short, repeatable setup use `POST /tasks/<id>/entangled { by, shoves: [1,2,3,4], strips: true }`.
  Choose any subset. The two stand empty-handed 0.9 m apart, the right side offset
  by 0, 0.1, -0.1 or 0.2 m respectively. Both use the task's body unless `opponent` names
  another body on the right. Sweep each one's legs inward by a target shove and push
  the upper trunk the other way by the same impulse. If both fall apart, slide them
  together once with a doubled shove. Both have stand orders. Only leg contact with
  both down within three seconds starts a pair. The summary lists each shove in order,
  `trace.json` has its `plays` in that order, and the strip names begin with the shove number.

  Further `POST /tasks/<id>/rises { by }` plays the committed change on the
  [way-up drill's twins](../reference/rising.md#the-way-up-drill). Training, named training
  traces and paired shoves take an optional `hz` of 120 (default) or 480. Confirmation
  always plays both rates. Recorded starts keep their original 120 Hz.
  `GET /tasks/<id>/rises` gives the latest training and confirmation, with the time from down
  to verified standing for each fall (control then candidate), attempts by technique and
  failure reasons. After a positive motion verdict, post with `confirm: true` once per
  committed code on the held-out cases at 120 and 480 Hz. At each rate require a successful
  attempt with the new way up, less mean time to stand, fewer rises over
  `STAND_WITHIN` (10 s) and no more failures. Failures count at the 30 s cap.
  Both runs must reach a physical fall on the same side with the same number of shoves.
  On furniture the mind can read down by height before the referee calls a fall by
  contact. A response then can change whether the drill shoves again. Play each solo
  setup first without ascents or repositioning, stopping at physical takeover. Where
  the mind read down earlier, hand that same saved fall to both fresh minds and
  charge both from the first down signal, including the wait for physical takeover.
  A trace marks this handoff with `fall.neutral`. If the setup never reaches a physical
  fall, play both routes as usual and fail pairing if either falls. Where physical
  takeover comes first, and in bouts, pair the ordinary runs on exactly the same tick
  and pose at the first down signal. In a trace, `fall.start` is that signal and
  `fall.takeover` the referee's call. The drill still verifies the stand and walk
  from physical takeover. A case where neither falls counts for neither.
  Close requires the current confirmation and verdict.
- **Repair falls in an installed strike** with the owner's approval. Before the fix, save a
  clean main `POST /lapses` on the holder and opponent at the chosen `starts`. Pin it once on
  an open task here with `POST /tasks/<id>/regression` and `{ by: "owner", note, commit,
  fighter, against, starts, stage }`. Or give `regression: { commit, fighter, against, starts,
  stage }` at opening with the same approval. The variation must have passed a previous
  installation on this body. Set `maxUntouched` at opening without a bar, trade or feet gate.
  Its changes still get a motion look. Probes play the cell only. Training, decision replays
  and installation are skipped.
  Save the same `/lapses` on the committed fix. `GET /tasks/<id>/regression` reads both sets,
  as does close. Each needs both sides of every gap with the same fighters on clean main.
  To close met the current look must show the motion (`looks` or `motion`), untouched falls
  must decrease and meet the limit, and each set must have repeat hits. Pair by gap and side
  for score (a draw counts half) and the share of bouts with a repeat in an opening (as in
  `/repeats`, once per bout). Neither may drop by more than two standard errors of its paired
  differences. The close keeps this reading. These bouts add no ratings results.
- **A task is worked until it is done** (`met`): installed, and its finish met. The owner,
  2026-12-05: "if the skill development fails, that's not good, i want it to succeed -- why would
  we want to stop it if the goal is to finish it?" One closed before that is recorded not met
  with why (`note`), and may be reopened.
- **Widen one case at a time** (the other hand, loadouts, approaches, moving targets, misses),
  keeping the earlier cases in the mix.
- **Confirm once on the cells' cases at 120 and 480 Hz.**
- **Register it** (its Option kind in `OPTION_KINDS`; a way up's technique with its `purpose`): a
  Mind naming no Options fights by every registered one (`optionsOf`), so there is no list.
- **Install its record and its predictor in one change.** The game prices a skill by its
  predictor, fitted from forks of fights (`node research/skills/predictors.mjs --write`, past the
  gate on its look). The full fit uses all banks of `PREDICTOR_BANKS`. The hub's fit
  uses `--entrant` to read the task's matchup and keeps predictors it did not fork.
  Each bank holds a matchup's fights
  (`node research/minds/bank.mjs <entrant> --every 10`), forked where the skill is on offer, every
  Option there held to its exit (`node research/minds/fork-bank.mjs <entrant> --only '^<skill> '`).
  A skill the Warrior does not hold is a matchup of its own, a Warrior holding it
  (`option-tuned/man/empty,empty+straight-punch/head`), named in `PREDICTOR_BANKS`: its Minds fight
  with it warm, where `--skill` adds it cold at each state. Every Option forked is fitted, not
  the Mind's picks alone: a Mind picks a strike where it did well (fitted on the picks, the
  punch's done read 0.20 high, `adfba534e`).
- **Read its predictor where it was not fitted** (`node research/skills/predictor-read.mjs
  <entrant>`): on the bank's forks held out by state, against the predictor in place, one fitted
  on the picks alone and the forks' mean; each quantity's bias and error with how sure each is,
  `--by` a quantity by range, postures, phase and body. Its form is widened only where this shows
  error the forks can resolve (a level of which limbs hold, `holdsOf`: a line in held mass read
  the empty-handed man's staged roll from his back at 0.70 s, his trials 3.20).
- **Play its table cells** (`npm run evaluate -- table --body <model> --skill <name> --fresh`). A
  drill gain with no cell moved is a skill the game does not use, and a search's figure is never
  the skill's until it is installed and chosen.
- **A skill is just a skill**: in every Mind that can use it by that Mind's config, never behind a
  preset or a helper of its own.

## Every step

### A skill's value

- **What the skill gains in play, in the game's terms** (the time an order takes, the life a blow
  takes and costs, the life a guard keeps), read paired against the version before, beyond one
  version's spread read twice. A fall is priced as its time down and its rising. Its first reading
  is its baseline (`npm run evaluate -- table --baseline`).
- **One graded score a trial**, the search's objective and the training reward alike. Form is
  graded by nearness, never pass or fail; a blow that did not land scores up to 0.05 hp a second
  below its value by how near it came (`searchScore`, `research/drill-trials.mjs`).
- **Read physical facts** (contact by collider, speed, energy, path, falls), never an executor's
  phase labels.
- **A blow's worth is the mass behind it**: speed or touch alone accepts nudges (`54a592aa`,
  `127eb165`, `ed11435a`); energy alone gives motions the owner rejects (`a6e778e2`, `abfa50e3`);
  bout wins and Elo do not measure a strike.
- **No fixed pass-or-fail number without a baseline**: such bars were missed or moved to fit
  (`7db04797`, `bcd4f589`, `1d958355`, `41766c12`).
- **A change to the body, its contacts, the engine, the rate or the command delay voids its
  schedules, records, actors and predictors** (`d22b1c7a`, `735962c8`, `9e7d7603`, `5e9208e9`,
  `de9d8496`).
- **A bug is fixed to its own layer's contract**; what it breaks above is fixed next, each cell
  that drops named in the commit.
- **Reference figures are a scale**, reported beside a reading; they decide nothing.

### Research scores on its drill

- **Which opportunities a strike misses.** Ask the hub for `POST /opportunities` with
  `by`, `entrants` (one for a mirror or two, striker first), `variation`, `limb` and
  `count` (decisions to sample). The returned log names the bank. Use that commit as
  `bank` on subsequent calls to keep the same starts, and `compare` to read another
  variation's readiness for the same limb on them. `split` is `develop` or `confirm`,
  disjoint by bout. The diagnostic samples before checking reach. Its worker alone
  admits a strike the executor puts out of position or beyond reach, keeping physical
  refusals and resource conflicts. It counts only actions actually begun and reports
  how many starts that leaves. It lists wounds from the named limb through recovery
  and counts the life dealt during commitment. Each row keeps the stage times, whether
  the striker fell and its striking point's world path during commitment.
  Compare the life missed per start beside how many swings hit, missed, were correctly
  declined or were declined despite dealing damage. The comparison changes which
  swings would be offered, holding the motion fixed. The task's ordinary fights still
  decide what offering the strike brings.
- **A search, a training run or a screen plays its drill's training twin** on the drills' Mind
  (`option-ranked`) at 120 Hz, the game's rate; as its best rises (at most every ten generations)
  that best is read at 480 Hz in the background, and one losing more trials there is told at once.
  The cells' own cases are held out and played once at 120 and 480 Hz before a record is kept, the
  worse counting. Every damped aim is exact over the world's step (`damping`,
  `src/control/approach.ts`), so a response is a time, alike at every rate; the 480 Hz confirmation
  stays for the engine's own step. A record failing at 480 Hz is a dependence on the rate: find the
  setting or mechanism that differs between the two, fix it at its root, and resume the search
  (the front kick's best, asking a path response of 13 ms under the explicit step that was there,
  read 0.33 at 120 Hz with 1 fall in 32 and fell in 21 at 480; exact, 0.10 with 17 falls and
  0.07 with 16). A situation only research plays is a gap, closed by adding it to the drill.
- **Drills read no predictor and search no tree**; predictors and the tree are a fight's.
- **What is on offer** (`node research/minds/offer-read.mjs <entrant>`): each Option's share of a
  fight record's decisions its search weighed it at and the body took it, by how the foe stands or
  lies and the phase. An Option seldom on offer where it should be is its skill's or its Option's
  defect, not a price's.
- **What a fight costs** (`node research/minds/fight-cost.mjs`): what the empty-handed man's
  mirror loads, each key's size, and with `--dist` its packed file in the built game; the first step's
  time and the steps' after it, and with `--profile` where the first step went.
- **A predictor measures an Option's outcomes, falls among them**, from forks of fights. What it
  read the foe do is the foe's Mind's: read that before pricing a range by it
  ([the approaches](../approaches.md#minds)).
- **A part that reads a skill's record reads the search's tuning too** (`aimFor`,
  `src/minds/option/options/strike-kinds.ts`): the bite's aim read the record while the search tuned the executor.
- **A skill read on falls is developed on its drill's twin** (the way-up drill's `fresh` falls):
  placed starts never hold what the game's falls do (`55d4839f`).

### Comparing figures

- **Minds alike**: the same scenarios, bodies, physics, assists and scoring; a claim is
  `npm run match`, and a figure from another commit is read again.
- **Name the harness** (Node or page, engine, rate); never one seed; a conclusion is void once its
  reference is corrected.
- **Only the game's engine, rate and command delay count** (`66a46676`, `4acb557d`).
- **A strike's setting is believed on 24 to 48 bouts at gaps that did not choose it** (`8f55482d5`).
- **A bar is the owner's words**, its skill and baseline one command's protocols on the same
  trials (`--ablate`; `eb65bd3a6`).
- **A drill's own orders may make its figure**: read where the skill stood when each blow came.
- **A set of bouts that decides is read against three plays of what it changes**, a setting
  dithered 10 µm either side: a replay of the same code is the same bouts, so one set is one
  draw. Three plays of one fighter's 1,200 read 0.607, 0.619 and 0.572, ±0.024 where a set's
  own error said ±0.014, and four changes read on one set were called worse that were not apart.
  `POST /lapses` with `beside` plays the three, each gap moved by its dither, where they are not
  kept, and reads the set against their mean and spread and against each bout by bout.
- **A walk drill that asks what a fight asks tells lost ground and nothing else.** The man's
  `fight` cell (a fight's stands and walks, each in the gait his Mind asked it with,
  `d9658db39`) at 1,280 trials a play tells held and `paceOff` to 0.002; its falls and stubs
  follow no bout's, which come with a foe at reach. A steady walk's drill passed what bouts
  failed.
- **A fault is sized in the stored bouts before a mend is built for it**: how often it comes a
  bout, and the falls that follow it against any other second. Falls kept from bouts and
  replayed show a fault and over-draw it (6 of 20 for 4 in a hundred). `POST /sizes` counts it.

### Rootbound comparisons

The owner wants the solo Warrior to "reliably defeat all 3 without prolonged stalls".
A stall is "Over 10 seconds without enemy damage". Use the [hub panels](../architecture.md)
with no input, empty hands, the tuned Warrior against three standard skeletons with 2 HP,
otherwise stock stats and no Dungeon life drain. Count damage every physics step from the
start through the last kill, including the unfinished tail. Record each gap over ten seconds,
kills, last death, door opening, crossing and outcome. Measure travel after the kill separately.
The last death unlocks the door. Only walking through wins. Count losses and runs still
playing at 180 seconds as failures. Check override, completion, cancellation and handback
separately. A hold persists until released.

Compare one setting at a time on the same committed build, both resolved configurations,
opponents, seeds, engine, rate and command delay. Keep hashes of the loaded data too. A
version may replace only some assets. If another task changes the predictors, rerun both
sides, crossing the settings with both data sets to test an interaction. Check again on the
defaults that will ship. Use unseen seeds after tuning. Keep probes out of ratings and
training, and report the hub rating panel and era separately. Share the queue and lanes,
keep refits out of timed comparisons and requeue jobs refused after a checkout change.

## Training

How a skill's learned actor is trained: `research/run-train.py` (PPO) against
`research/run-learning-server.mjs`, once step 3 holds. A step skipped is the usual reason a run
teaches nothing. The server trains a gait's actor (the run's,
`research/skills/locomotion/environments/run.json`) and a mind learnt whole; it trains no strike's.
A strike's actor trained on its drill's trials raised the drill and left its fights unmoved, and
nothing yet trains one on its fights.

- **Authored first, gated**: the server refuses to start until the look at the movement its
  environment trains (its file's `look`), played with the actor off, passes at least
  half its drill's trials (`requireLook`, `ALONE_FLOOR`); a search over a skill
  that holds an actor reads the same. Below half, the work is its code and looks, not training.
  No rule in [the approaches](../approaches.md) overrides the steps below.
- **Past half, authored work goes on toward two-thirds** of the trained skill's pass share while any
  authored idea is left (the owner, 2026-12-02: "if there are still ideas after reaching 50%+,
  then keeping going to 66% (or more). Training is very slow, so I want to squeeze as much as
  possible from authored code"; `owner-authored-first`). The plan lists, for the skill, each
  authored idea tried with its reading and the ideas left; training starts only when none is
  left or two-thirds is met.

- **One actor, one environment**: one actor steers every phase it covers; a weak phase gets more
  episodes, never a second actor (`7db04797`). The controller under it stays fixed while it trains.

Before the first run:

1. **The plan names the value and its development cases**, taken from the game: 8 or more a phase,
   varied in start, side, direction and target, none a training episode's exact start.
2. **The seed's baseline**: a kept actor (`research/runs/<task>/README.md`) played once on those cases.
3. **A changed body, observation, action, timing or controller makes a seed, not a reading**:
   retrain it 2 to 5 M decisions (`--start`, `--start-layout`, `--critic-first`), inputs added under
   `--freeze-normalization` (`52776b0a9`). A run waits for the finished design.
4. **A starting spread the seed survives** (`--log-std`), noted in the plan.
5. **Starts are reached states**, warm-ups played and cached; never a set velocity or pose.
6. **The reward is the value the checkpoints are ranked by**; an episode ended by a fall is charged
   the rest of its value.
7. **Parity once per environment**: the seed reproduces the game step for step
   (`research/learner-adapter.mjs`), on the pooled environment too.

The run:

```powershell
.tools/ai-lab-venv/Scripts/python.exe research/run-train.py --config .tmp/<task>/<run>/config.json --output .tmp/<task>/<run>
```

- **The defaults** (256 hidden, learning rate 3e-4, 20 M decisions, a checkpoint every 1 M), changed
  only for a named reason; `workers` set to the logical processors.
- **Priced from the first chunk**, world steps over decisions counted; slower than 1 M decisions in
  45 minutes is profiled (`--profile`) first.
- **Not judged before 2 M decisions**; read the trend of the value's `--keywords`, not the last line.
- **One run, one question**: a reward or curriculum change is a new run from a kept checkpoint.

### Choosing a checkpoint

1. **Play every kept checkpoint on the development cases**; training return never chooses, and
   held-out cases are played once, on the chosen one.
2. **The best by the value over every phase trained so far**; often not the last.
3. **Install it at once and play it in the game**, with its own predictor (`8f55482d5`); a failure
   there is a case the plan lacks. An install the owner asks to watch is made once. The writer
   checks it (`installShares`): the look alone passes the training gate, the same trials played
   with the new actor (`npm run look -- <body> <variation> --tuning <its settings> --actor`), and
   both pass shares are written in the record's `made`; alone under two-thirds of the actor's
   (`ALONE_AIM`), it is refused unless a plan lists the skill under "Authored work open".
4. **Polish**: resume it into a new folder for 2 to 5 M decisions at `--lr 1e-4`.
5. **Kept when the value rises against the baseline**, paired on the same cases, each loss named.

The curriculum and plateaus:

- **Stages add phases in order** (the core act, entering it, leaving it, variations, the game's
  situations, loadouts and disturbances), each resuming the last stage's checkpoint with its
  episodes kept in the mix, about half. A phase the seed already does is in from the first stage.
- **A stage opens only when some of its cases succeed**; a phase that nearly always fails teaches
  avoiding it. Within a phase, the smallest change first.
- **A plateau is 5 M decisions without a kept gain.** Check the environment first: most failed runs
  were its defects (`5e20a7f2`, `d7a61762`, `ca7203c0`, `7db22ea2`). Then change one thing as a new
  run. A controller retuned under an actor is judged only after the actor is retrained on it.
- **Under SAC a long decision stalls every environment**; PPO's workers do not wait on each other.
- **The learner steered again as an episode's next decision** (`again`), each blow paid as it lands
  (`dealt`).

### Copying a network small

A trained network is shipped as a copy of it in 8 KB or less (`tests/runtime-data.test.mjs`), made once the skill is kept:

1. **Its decisions are taken from bouts, not from its drill**: every input and answer (`motion.learner.inputs`, `.outputs`) traced
   on the kept moments of some 80 bouts, 30,000 decisions or so.
2. **One layer of 64 units, fitted to the network's own answers** on those decisions and on three more of each moved by .3 of an input's
   spread, half a batch from either: 20,000 steps of 1,024 at a rate from .004 to nothing by a cosine, each answer weighed by its joint's
   speed limit squared. Inputs centred, scaled and clipped at 5; weights in 8 bits a row (`eightBits`).
3. **What it gives of the pushes, on bouts held out, only picks what is played.** At 78% (64 units) both punches' copies fought
   level; at 73% (32) one fell short. Taking inputs away cost more than taking units.
4. **Judged as a setting of its skill**, taken out again once it is judged: the same kept moments, then 300 bouts beside the network's on the same starts, on two
   setups, as one setup's reading was -3.8 and the other's +3.3 in a hundred for the same pair. Kept, it takes the network's place in
   the skill's record, and the network stays in Git to copy from again.

### Measuring what an opponent costs

Freeze the opponent estimate across a comparison of skills: `pressure` is `observed` by default and
`independent` in the empty-handed Warrior's default, and neither knows the opponent's skills. Keep both
seats' other settings fixed. Changing the estimate itself is a Mind experiment. The hub describes it at
`GET /tasks/pressure`.

1. Reserve opponents, behaviours and gaps first. Use `POST /tasks/pressure` with `by`, `pairs`
   of entrant names (`mind/body/left,right`, observer first), `gaps` in metres and `split`
   of `train`, `test` or `final`. Each pairing plays both ways. The observer uses Option Mind.
   The other seat can use any compatible entrant. Each log's filename before `.log` is the run id.
2. The [capture](../../research/minds/pressure-run.mjs) reads the delayed view every tenth of
   a second, including between decisions, with the foe's phase as each way of reading a blow says it
   (`phase` at the head, `feet`, `body`), every touch its relative motion brings within a second
   (`contacts`, `src/skills/perception/contact.ts`), what the foe was in fact striking with, when and how its trunk and fist stood,
   and the touches that wounded the observer. The life timeline labels future losses. The record
   in `.cache/hub/pressure/` keeps the settings, code digest, fights and, for development tests,
   a save at the first close approach. Two views of one mirror count as one fight for uncertainty.
3. Send `POST /measures` with `by`, `fits: ["pressure"]` and `records` listing training and test ids.
   The [fit](../../research/minds/pressure-observed.mjs) writes a candidate `.model.json` and
   a `.report.json` beside the records. It refuses final fights and forks. Inspect errors in reach,
   by opponent and by posture, including the loss over whole spells down. Predictions at adjacent
   times overlap. Their sums check calibration on those samples and are never a bout's damage.
4. Install the selected fit as `assets/minds/observed-foe-pressure.bin` (`node scripts/data-file.mjs <fit> <asset>`). Send `POST /tasks/pressure`
   with `by`, `replay` set to a development test id and `minds` listing the comparison presets
   to see three seconds from the same saves. The settings must leave the saved memory
   compatible. Decide in full fights on the reserved starts,
   pairing by observer body, opponent, side, gap and seed. Compare wins, draws, losses, damage,
   longest time without contact, falls and cost. Report the split when opponents disagree.

## What to keep

A run's output goes to `.tmp/<task>/`, deleted with the task. `research/runs/<task>/` keeps only
what a later run reads (a chosen `model-<n>.zip`, `normalize-<n>.pkl`, `policy-<n>.json`,
`layout.json` and config; rows a comparison reuses) and a README naming each file; it is outside
Git, and `npm run clean` lists its strays. A dropped run keeps nothing; its reading goes in the
commit message. `npm run evaluate` keeps played rows in `.cache/evaluations/<id>/` and its results
in `assets/evaluations/<id>.bin` ([the architecture](../architecture.md#evaluations)). A pooled
environment's starts (`.cache/starts/`) hold the minds' memory as saved: a layout or skill state
given a field loads none of them, so move the learner's folders aside with the change.

## Traps

- **Removing the actor to read its controller after a learned warm-up**: the controller may not
  continue from where the actor left it, and its failure is then the removal's.
- **A source copied into a run's folder** imports the live `src` and nothing type-checks it.
- **A fall in a fight blamed on the foe**: trace one before reading a fight's falls (what
  touched the body, and what its gait was asked). The rat's trot, asked to back off a foe it
  faced, trod in place and tipped over with the man touching nothing (`425cc6643`).

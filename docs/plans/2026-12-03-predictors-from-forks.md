# The predictors fitted from forks

**Begun 2026-12-03.**

## The goal, in the owner's words

On 2026-12-03, on the head punch's install, which asked for its profiles: "we removed profiles
because the concept was fundamentally unscalable"; "don't we have the new record fork capability
(and related capabilities) that is strictly more powerful than the profiles?"; "go with (a), fit
the predictor from forks"; "make the fork fit its own plan first. we want to get rid of the
profiles."

The work: every predictor the game reads fitted from forks of fight states, and the profiles (the
drills' sparring tables, what writes them and what reads only them) gone. The head punch's install
([its plan](2026-12-02-head-punch.md), step 5) waits on it.

## Where it starts

Read on 2026-12-03 at `37fb45243`, nothing played.

- **The game reads predictors, not profiles** (`5ba47c5e0`): a Mind prices an act by its skill
  variation's predictor (`predicted`, `src/skills/framework/outcomes.ts`), else by the hand-set
  guess (`guesses.strike`, `src/minds/option/options/strike.ts`). Each table of predictors is
  fitted by `research/skills/predictors.mjs` from a table of profiles (`PREDICTOR_TABLES`, `rowsOf`):

  | Predictors | Fitted from | Each skill's trials and bodies |
  | --- | --- | --- |
  | `assets/skills/strikes/strike-predictors.json` | `strike-profiles/strike-profiles.json`, 10.4 MB | the moving punch 8,289 (the man, the woman, the skeleton); the front kick 3,001, the bonk 113 (with the club), the low front kick 111 (the man); the bite 389 (the rat) |
  | `assets/skills/locomotion/step-predictors.json` | `step-profiles.json`, 0.46 MB | the back step 463 (the man) |
  | `assets/skills/recovery/edge-predictors.json` | `edge-profiles.json`, 0.42 MB | flatten 316, the front sit-back 606, the sit-back 64, the staged down 75, the staged roll 577 (the man, the woman, the skeleton, each loadout); the brace 146 (the woman, the skeleton) |

- **The profiles are drills' trials at drawn starts against a drill's foe**, written by
  `research/skills/strikes/strike-profiles.mjs` (the Strike drill's `sparring-drawn`,
  `sparring-judge`, `sparring-feet`, `sparring-bite`, `sparring-laid`),
  `research/skills/strikes/bout-profiles.mjs`, `research/skills/locomotion/back-step-profiles.mjs`
  and `research/skills/recovery/edge-profiles.mjs`. Besides the fit, they are read only in research
  (`struck-held-out.mjs`, `bout-readings.mjs`, `strike-keys.mjs`; `predictor-read.mjs`'s written
  forms, `written-forms.ts`), by `tests/skills/profiles.test.mjs` and `tests/look-gate.test.mjs`,
  and named among what `assets/minds/switch-costs.json` was fitted on. The archived runs under
  `research/runs/` hold copies of them.
- **Why not profiles** (`docs/approaches.md`): a strike chosen, priced from its profile, read at
  about 1.5 times what it gave; a profile measured at drawn starts misprices the moments a Mind
  chooses, and holds the steps of the drill's foe it was measured against. Their growth with pairs
  of bodies was mended in them (the struck body as numbers, 51 strike profiles to 17; a loadout as
  numbers, 83 edge profiles to 17), and a predictor reads every body by its numbers.
- **The forks**: `research/minds/fork-bank.mjs` forks a matchup's bank (`bank.mjs`) once for each
  Option on offer at a state, each held to its exit; `--skill` adds a skill the side does not hold,
  `--only` and `--pick` fork fewer. A fork's run records where it began (`run.from`: its posture,
  range, apart, phase, both bodies' places and velocities), what it dealt and took, its seconds,
  how it ended and where (`run.to`, `exit`). The banks are the Warrior's empty-handed mirror's
  alone (`.cache/bank/`, outside Git). The newest, at `21601a7fe`: 11,156 states, its 11,786 lines
  nearly all `--pick`; among its forks the punch 2,208, the kick 392, the back step 404, flatten
  and the front sit-back 112 each, the staged roll 80, the staged down 8, the low kick none.
- **What the record fits is per matchup**: `npm run measure` fits a matchup's bodies from its own
  rows and refuses a fit that moves another pairing (`research/minds/fits.mjs`, rule 2). A
  predictor fitted from forks reads a body it has no fork of only by its numbers.

Not known: how well a predictor fitted on the man's mirror reads the woman, the skeleton, the rat
and the loadouts; whether to fit on every Option forked at a state or on the Mind's picks alone (a
strike read unselected gives about 0.4 of itself, `docs/approaches.md`); and what each quantity a
profile records and a fork does not (`recovers`, `done`, an end's share) is read from.

## How it is read

- **A fit is judged on forks it was not fitted on**, held out by state, against the predictor in
  place on the same forks (`predictor-read.mjs`, and `--record`, the strikes a fight record's Mind
  ran): each quantity's bias and error with how sure each is.
- **It enters pickable** by the config path the predictors took (`eed587bcb`): the fork-fitted
  predictors are assets of their own beside the profile-fitted ones, either picked in the game;
  the fingerprint and the inventory, each case and row they move named.
- **The game's fighters judge it**: the frontier fighters (`GET /frontier`) reading the
  fork-fitted predictors proposed to the hub (`GET /tasks/ratings`), beside the same fighters
  reading the profile-fitted ones.

## Where it stops

- **Met**: every predictor the game reads fitted from forks and the game's default, the profiles
  and what writes or reads only them deleted, and the recipe's install step saying what is done in
  their place.
- **A skill whose fork-fitted predictor reads worse** on held-out forks than its profile-fitted one,
  with forks at more states and its form widened not mending it: the run stops and reports each
  quantity's reading, the profile-fitted one left pickable.

## Steps

### 1. One predictor from forks

The man's moving punch (`straight-punch/moving`). `predictors.mjs` fits a predictor from forks:
each fork of the skill's Option a row as a profile's trial is (`rowsOf`), its start from
`run.from`, its bodies' numbers from the bank's matchup, the Mind's settings, its limb from its
Option, its outcomes from its run; each quantity a fork does not record named, with what reads it
instead. Read held out against the profile-fitted one, on every Option forked and on the picks.

**Read on 2026-12-03 at `adfba534e`** (`predictor-read.mjs --forks option-tuned/man/empty,empty`):
the Warrior's mirror banked on the game at `dbe619d00` (144 bouts, every 10th decision, 10,237
states), forked at the 6,032 states one of the acts below was on offer (`--only`), every Option
there to its exit: 31,884 forks. Held out by state in 5 folds; each figure is the forked
predictor's squared error less the one in place, on the same forks.

- **What a fork does not record**: the limb's recovery after its run (`recovers`): a forked
  predictor has none, its Option's run being all of it. An end's share is a ground act's alone.
- **The punch** (4,375 forks): dealt −0.00061 ± 0.00006 (the one in place over-reads it, bias
  +0.019 of a life bar, and reads worse than the forks' mean; forked reads better than the mean by
  0.00023 ± 0.00003), taken −0.0066, done −0.038, seconds −0.014, where it leaves the two −0.017.
- **Every Option forked, not the picks alone**: fitted on the picks, the punch's done is read 0.20
  high and its dealt 0.010 (the picks less in place, done +0.0025 ± 0.0056, dealt −0.00049); a
  Mind picks a strike where it did well.

The read on the old bank (`21601a7fe`, the game before the jolt, its lines nearly all picks)
agreed on the punch.

### 2. Every skill the man's mirror holds

The kick, the back step and the empty-handed man's ways up, each from the mirror's forks; where a
skill is forked at few states, more (`--states`, `--only`). The low kick, which the Warrior does
not hold, from the mirror of a Warrior holding it (`option-tuned/man/empty,empty+low-kick/front`),
banked and forked as any matchup: a fighter holding a skill is a matchup of its own, its Minds
warm, where `--skill` adds it cold at each state.

**Read on 2026-12-03 at `adfba534e`**, the same forks as step 1's; forked less in place:

- **The back step** (21,052 forks): better on every quantity: seconds −0.097, where it leaves the
  two −0.013, down −0.0008, dealt −0.0030. Read on the old bank from 404 forks, it was worse.
- **The kick** (2,966): done −0.52, seconds −0.26, taken −0.052, where it leaves the two −0.0027;
  dealt +0.00005 ± 0.00002, where no reader beats the forks' mean (in place 0.00128, mean 0.00127,
  forked 0.00133): its own folds chose a middle penalty (10, levels 100), not the strongest.
- **The ways up**: flatten (1,284 forks) done −0.89, seconds −1.35, its end −1.41; the staged
  roll (1,092) seconds −0.29; the brace while tumbling (508) its end −0.66; the front sit-back
  (292) seconds −0.43, down −0.019; the staged down (292) its end −0.030; the sit-back from 12.
  None worse beyond its noise.
- **The low kick**, from the mirror of the Warrior holding it (`e34ccee88` seats a recorded
  bout's entrant holding its variations; before it, that mirror was the plain one's) banked at
  `dbe619d00` (12,758 states) and forked at the 1,036 the low kick was on offer, 6,094 forks: better
  on every quantity than in place and than the mean: done −0.47, dealt −0.0072, seconds −0.46,
  down −0.042, where it leaves the two −0.084.

### 3. The bodies and loadouts the mirror does not hold

The woman's and the skeleton's punch, the rat's bite, the club's bonk, the ways up by loadout:
first read by their numbers from the man's forks, held against their profiles; where they read
worse, banks of the tournament's matchups that hold them, forked and fitted the same way.

### 4. Pickable, and the hub

The fork-fitted predictors as assets of their own and a Mind's setting; what Options bring
fitted again on the prices they make (`npm run measure -- <entrant> --fits brings`), since it
corrects the predictor's price; the frontier fighters proposed to the hub reading each.

Landed at `cba5c6384`: `predictions.predictors: "forked"` (the mind editor's "An act's outcomes are
read by"), the forked tables fitted from the Warrior's mirror and the low kick's (the bonk and the
bite none yet, priced by hand under them), and a `<preset>-forked` twin of each frontier preset
that reads predictors; what Options bring read from `brings.json` under either until measured.

**Read on the hub on 2026-12-04** (`GET /ratings`, `/frontier`), each twin proposed at
`cba5c6384` with its frontier fighter's configuration, played against the frontier; each its
rating beside its original's, and its bouts against it (won, drawn, lost):

- Tuned, initiative 0.5: 1033 (`option-tuned-initiative-0.5-forked-3e6979`), its original 1125;
  7-0-15.
- Tuned, initiative 0.6: 957, its original 1055; 6-0-16.
- Tuned: 944, its original 1004; 11-0-11.
- Imitator: 948, its original 962; 13-0-9; on the frontier, cheaper than its original.
- Learned from outcomes: 927, its original 845; 8-12-2.

The Tuned twins rated lower beyond the noise of 22 bouts a pairing, the learned ones as high or
higher. Each read `brings.json`, measured on the drills' predictors' prices.

**What Options bring measured on the forked prices** (`5a923e2a7`, `brings-forked.json`, the
forked Tuned mirror's 144 bouts; held out, standing roots' taken at a mean error of 0.042 against
0.063 as priced, dealt 0.039 against 0.046), the three Tuned twins proposed again: each rematch's
own bouts against its original 11-0-11 (initiative 0.5, 0.6 and the Tuned); against the others,
initiative 0.5's 9-1-12 with 0.6's original and 12-0-10 with the Tuned, 0.6's 12-0-10 with 0.5's.
The hub's ratings hold both plays' bouts: 1015, 1007 and 968, beside 1115, 1061 and 1001. Even
with their originals, the forked predictors wait on step 3 to be the default: the bonk and the
bite have none.

### 5. The default, and the profiles deleted

The fork-fitted predictors the default; then deleted: the profile-fitted predictors, the three
profile tables, the scripts that write them and the research that reads only them, the drill
rungs only they play (each checked against the table, the searches and the tests first:
`sparring-laid` is also the low kick's search's), and their tests. The recipe's install step and
`docs/architecture.md`'s lines on profiles are rewritten to say what is done in their place. The
archived runs under `research/runs/` are the owner's to keep or delete.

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

### 2. Every skill the man's mirror holds

The kick, the back step and the empty-handed man's ways up, each from the mirror's forks; where a
skill is forked at few states, more (`--states`, `--only`). The low kick, which the Warrior does
not hold, from the mirror of a Warrior holding it (`option-tuned/man/empty,empty+low-kick/front`),
banked and forked as any matchup: a fighter holding a skill is a matchup of its own, its Minds
warm, where `--skill` adds it cold at each state.

### 3. The bodies and loadouts the mirror does not hold

The woman's and the skeleton's punch, the rat's bite, the club's bonk, the ways up by loadout:
first read by their numbers from the man's forks, held against their profiles; where they read
worse, banks of the tournament's matchups that hold them, forked and fitted the same way.

### 4. Pickable, and the hub

The fork-fitted predictors as assets of their own and a Mind's setting; what Options bring
fitted again on the prices they make (`npm run measure -- <entrant> --fits brings`), since it
corrects the predictor's price; the frontier fighters proposed to the hub reading each.

### 5. The default, and the profiles deleted

The fork-fitted predictors the default; then deleted: the profile-fitted predictors, the three
profile tables, the scripts that write them and the research that reads only them, the drill
rungs only they play (each checked against the table, the searches and the tests first:
`sparring-laid` is also the low kick's search's), and their tests. The recipe's install step and
`docs/architecture.md`'s lines on profiles are rewritten to say what is done in their place. The
archived runs under `research/runs/` are the owner's to keep or delete.

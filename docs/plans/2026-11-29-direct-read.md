# The direct read

**Begun 2026-11-29, by the owner's order.** This plan adds a way of choosing with no search: the
Mind reads each Option on offer once, with a fitted predictor, and takes the best. The fight
record, the fitter, the forks and the rules are
[the measured-mind plan](2026-11-25-measured-mind.md)'s and
[the forked record](2026-11-26-forked-record.md)'s; this plan uses them and keeps their rules.

## The goal, in the owner's words

On 2026-11-29, of what the Mind's search does: "Everything except for Options chaining can be
done better with trained predictors (and in many cases is already in place). Re Option chaining,
the original idea was a type of look-ahead search, but that's not what's really happening, is it?
Since option outcomes are so noisy, and search trials are so few, what is it really doing and can
we do it better without the profiles?" Of a tree kept for a body on the ground: "Being on the
ground or not is an arbitrary distinction, it's all just Options". And of this plan: "Please write
a plan to add this, with the goal of beating the PUCT while standing or down."

Earlier in the same work, of what it is for: "how can we measure the quality of the implemented
Option Mind, to be able to systematically identify mistakes in order to iterate on improving it",
and whether that can "allow unattended development of the Option Mind as an improvement loop".

## What earlier readings say against it

The owner was told the read would be fitted to the life that followed each Option. Four readings
in [the approaches](../approaches.md#minds) and the forked record say that label alone will not
rank a state's Options, so the design below is not that one, and the win is unlikely:

- **The Option chosen adds nothing to what followed, beside the state.** Trees fitted to what
  followed 644,338 mirror states read R² 0.108 at 20 s with the Option's class or without; the
  classes lie 0.004 to 0.006 apart at a state where a state's noise is 0.50.
- **Lines drawn at random do as the search's own.** Of 29,797 root lines drawn at random in 480
  bouts, every class of Option was within noise of the search's choice over 3 s. "Strength
  against this Mind is not to be had by choosing otherwise among these Options."
- **A pick made by playing each Option forward gains nothing measurable**: +0.014 ± 0.019 of a
  bar at 2 s, 0.000 ± 0.016 at 4 s (the forked record).
- **A fork of one choice against another measures no commitment**: past it both arms are the
  same Mind. And one round of fitting a value to a Mind's own play bought nothing.

Those were read on older Minds and by the Option's class, not by what an Option says of itself.
But a read fitted only to what followed would be mostly noise between a state's Options, and a
Mind that takes the best of noise plays at random.

## The design

So the read has two parts, each fitted and each tested on its own.

- **The copy.** For a state and one Option: the worth the search gave that Option's line. The
  record holds one such label for every line of every root, with no noise, in the millions. A
  Mind that takes the best by the copy does what the search does, at one read an Option. This
  part is what can play even with the search for far less thinking.
- **The correction.** For a state and one Option: what followed it, by the Mind's objective, less
  what followed the search's own choice at the same state under the same nudge, both forced and
  held alike. It is fitted to forks alone. Differencing takes the state out of the label, which
  is most of its noise, and both arms are nudged and held, so neither biases it. This part is
  the only one that can beat the search, and the readings above say it may come back empty.
- **The read** is the copy plus the correction. Both read the state as the measured bringing
  does (`BRINGS_STATE`, `src/minds/option/predictions/brings.ts`: the fitted value's features that
  read no Option on offer) and the Option by what its model says of one try, before the measured
  bringing: its seconds, what it deals and takes, whether it is open, how far its likeliest end
  moves the body and how far from the foe it leaves it (`BRINGS_LINE`), and with them that end's
  chance and whether it leaves the body standing. Never its kind or name. One set of trees, the
  body standing or lying. The fitter and the game's reader are those in hand
  (`research/minds/boosted-trees.mjs`, `treesAt`).

What this costs, said now:

- **The copy is of one Mind's settings.** The search's worth has its objective in it (aggression
  4, initiative 0.3 for `option-lean`). A Mind set otherwise needs its own copy: one play of the
  record and one fit.
- **The search and the Options' models stay as the tools that make the labels.** The profiles can
  leave what a fight loads (steps 8 and 9). They do not leave the repository while the copy is
  made from a search that reads them.

## The bar

The agent's reading of "beating the PUCT while standing or down"; the owner's to change.

1. **One path for every Option.** One read, one fit and one way of choosing serve every Option.
   Nothing in the chooser, the fits or the rows branches on whether the body stands or lies;
   posture is a number the read takes, as the fitted value takes it. States with few Options on
   offer are sampled more often (step 2); that is a sampling weight, not a second path.
2. **The match is won.** `option-direct` against `option-lean` (the tree guided by the prior, 10
   runs), both the empty-handed man, over the 288 bouts of `warrior-drawn`
   (`npm run match -- option-direct option-lean --protocol warrior-drawn`): its score over 0.5
   with the low end of its interval over 0.5, as the guided search's own was read (0.619, 0.555
   to 0.678).
3. **Neither posture is lost.** Over that matchup's bouts, for the seconds a body was up and the
   seconds it was down apart: the life dealt less the life taken a second, and the seconds from
   each fall to standing. Each within a tenth of the search's own figure or better, its interval
   said beside it.

**Short of the win**, a Mind that meets 1 and 3 and scores within 0.05 of even is the plan's
second outcome: kept pickable and reported with its thinking beside the search's. A decision at
one read an Option is a gain in scale (the measured-mind plan's rule 7), smaller than it sounds
until step 7: what is known, below, says how much.

## Steps

Scope throughout: the empty-handed Warrior's mirror. Each step follows the measured-mind plan's
procedure where it applies (name it, build it as a kind, look at its prices, read it on its
scope, install and confirm), with a fresh reader told to refute it. Runs use 4 workers, are
stopped by their PID and go on when run again, and say their price from their first chunk.

1. **The copy, from a record played now.**
   - This machine's record is of 2026-11-27 (231 rows, lines of 10 fields, before the line's end
     was kept and before the measured bringing, falls, ground's tries and going were installed),
     so its lines price Options as an older Mind did. `option-lean`'s mirror is played again on the game in
     hand (`npm run measure -- option-lean/man/empty,empty --again --fits value`: 144 bouts).
   - A line gains its likeliest end's chance and whether that end leaves the body standing
     (`LINE`, `research/minds/record.mjs`, written by `research/minds/record-worker.mjs`); a row
     played before reads them absent.
   - `research/minds/follows-fit.mjs`: each line of each root, its features and the worth the
     search gave it less the worth of the root's best line. A fit of the measuring command
     (`FITS`, `research/minds/measure.mjs`), key `follows`, asset `assets/minds/follows.json`.
   - *Read*, held out by bout (`HELD`): how often the copy's best line is the search's best, and
     the worth the search gives the copy's pick less its own best, by how many Options were on
     offer. The second is the copy's regret in the search's own units, with no noise in it.
2. **The read in the game, pickable.**
   - `src/minds/option/predictions/follows.ts`: the asset's type, its check against today's
     features, and its reader for a body, as `brings.ts` has them. Its contract in
     `src/minds/option/contract/predictors.ts`, its data key in
     `src/minds/option/predictions/data/`.
   - A chooser kind of its own, `direct`, beside `valued`, `tree` and `ranked`
     (`src/minds/option/choosers/parts.ts`): each Option on offer worth what the read says. No
     run, no draw, nothing remembered. The selection after it is the choosers' own (`chooser`,
     `choosers/chooser.ts`): the keep, the letting go, the margin. Each line says where its
     worth came from: its end the read's source, the foe's move not priced, its orders its first
     step's (the measured-mind plan's rule 6).
   - Against a foe the read was not fitted on it has no reading. What the Mind does then is the
     smallest thing that keeps the body fighting, settled in this step and said in its report.
   - `option-direct` in `src/entrants/option/mind.ts`: `option-lean` with that chooser.
   - The record reads a direct Mind's roots: its hook hands over the lines where the read prices
     them, as `research/minds/move-prior-hook.mjs` hands over a search's. Without this a bout of
     `option-direct` writes rows with no roots, and steps 5 and 6 have nothing to read.
   - *Checks*: `npm run check`, `npm test`, `npm run build`; the fingerprint moves no case; the
     inventory names the new reading for `option-direct` and moves no other row; a headless look
     at the Arena with the mind editor open and `option-direct` picked.
   - *Its prices, looked at*: at a few traced decisions, standing and lying, with many Options on
     offer and with few, each Option's worth by the search and by the read, and what each takes.
   - *Read*: 24 `warrior-drawn` bouts against `option-lean`, and the thinking beside it. This is
     the copy alone. Far under even, it is traced before anything else is built: the copy's
     regret in step 1 says whether the fit or the game's reading of it is at fault.
3. **The forks for the correction.**
   - A bank on the game in hand (`research/minds/bank.mjs`), saving only at the decisions it
     keeps (it saves before every step today, 660 worker-seconds a bout against 145), and
     drawing half its states from decisions with fewer than 10 Options on offer.
   - `rollout` (`research/rollouts.mjs`) gains a mode that holds a forced Option to its exit, an
     open one a set time, then plays on to a cap, and gives back both lives at each change with
     the end rules' drain as a record's row keeps them. Today `hold` skips an open Option and
     `measure` stops at the exit.
   - `research/minds/fork-follows.mjs`: at each banked state three forks under one nudge, each
     20 s: the search's own choice, and two Options drawn from those on offer that claim what it
     claims (`overlaps`), so the selection cannot run both. A line a state in the bank's
     `follows.jsonl`, with the state's reading and each arm's line as the Mind priced it there.
     A state where an arm was refused is not read.
   - *Its price, from the first 100 states*: worker-seconds a fork and states a night. Before
     that reading the estimate is wide: 7.5 worker-seconds a fork of 20 s as the falls' forks
     cost, to 40 as a bout's seconds cost, so 500 to 2,500 states a night on 4 workers.
   - One batch, its count fixed from that price before it runs: two nights at most.
   - *Checked*: the arm of the search's own choice with no nudge and no hold ends on the trunk's
     poses, as the forked record's step 1 checks it.
4. **The correction, and its gate.**
   - Fitted in `follows-fit.mjs` on the forks alone: each drawn arm's features, and what followed
     it less what followed the own-choice arm, by the Mind's objective over 20 s. Five fits,
     each leaving a fifth of the bouts out, so every state is read by a fit that never saw its
     bout.
   - *The gate*, `research/minds/follows-pairs.mjs`: at each state, of the three arms, the one
     the read (copy plus correction) rates highest; what followed it less what followed the
     search's own. The mean over states, its interval taken over bouts, not states. Beside it,
     the same for the copy alone, and for an arm drawn at random, which must read the mean of
     the drawn arms: that shows the reading is sound.
   - **It passes where the read's mean is over zero by twice its standard error.** Then step 5.
   - **It fails otherwise.** One more batch of the same size is forked only where the mean is
     over zero by one standard error; then it is read once more and that reading stands. A
     failed gate ends the try at the win: the correction is not shipped, the copy is the read,
     and the plan goes on at step 5 for its second outcome.
   - The gate's splits, by Options on offer and by posture, say where a read is weak. They are
     not fitted apart.
5. **The bar.**
   - The full match (the bar's 2) and the thinking.
   - The same matchup played into the fight record on the tournament's `gaps-drawn` (the
     match's gaps; `--fits value`, nothing written), and `research/minds/by-posture.mjs` over
     its rows for the bar's 3.
   - Whether the gate ranked the two reads as the match did is said, as the forked record's
     step 6 asks of any such measure.
   - Met, or the second outcome met: `option-direct` is kept pickable and reported first. It is
     installed as a body's chooser only on the win, as the measured-mind plan's procedure
     installs a change (the fingerprint naming each case moved, a fresh reader's refutation
     answered).
6. **A round on its own play**, only after a passed gate. `option-direct` plays the measuring
   protocol and a bank of its own; the copy is not fitted again (there is no search in its
   play to copy); the correction is fitted on the new forks, taken against its own choice, the
   older forks counting half. The new read against the old over 288 `warrior-drawn` bouts. Two
   rounds at most, then what a round gained and cost is reported. This is the loop the owner
   asked about, run by hand before anything runs it unattended.
7. **The Option read without its model.** Until here the read takes an Option's seconds, dealing
   and taking from its model, which the profiles price. Here those are replaced by what the
   record measured of the Option's skill (the seconds its runs took, the distances they began
   from), kept as numbers with the skill, and by where the Option would take the body. The copy
   fitted again; its regret as step 1 reads it, and 288 bouts against step 5's. Kept where it
   plays within 0.05 of even or better: it is the read that needs no model in play.
8. **What still loads the profiles.** The inventory for `option-direct` lists each reading that
   still comes from a strike, edge, step or pressure profile: an Option's offer and its reach,
   a walk's site, the state's grace. Each is moved to numbers written when the profiles are
   measured, or named as kept with its reason. Where none is left, that Mind's parts stop
   naming the profiles among what they read, and a fight of two such Minds no longer loads
   them. *Checked* by the Arena's load: the requests and megabytes a Fight makes, before and
   after.

## What is known before it starts

- **The search is a one-step read where 10 Options or more are on offer**, and a tree below
  that, where a search with no deeper run scored 0.391 against 10 runs (the approaches). The
  copy takes the tree's result as its label, so it has what the tree found without running it.
- **The search's runs are little of its thinking.** A mirror case profiled at `ae9dfe934` (the
  approaches): the decisions 32 % of its time and the tree search 26 %, the Options' models 19 %
  (what each brings 8.3 %, a walk's 6.9 %, the ground's 3 %) and the leaf 5.9 %. Those two sum to
  nearly the search's whole share, so the runs themselves are a point or two, as the likeliest
  manner's saving read (2 %, the measured-mind plan's step 11). The direct read drops the runs,
  the leaf and the bringing and adds one walk of its own trees an Option: under half the
  search's time saved, by these figures. The rest is the Options' models, which go at step 7.
  So the thinking is read at step 2 and again at step 7, and the second outcome's worth is
  what those read.
- **A playout's worth spreads 0.09 to 0.18 of a bar** where a state's Options' means spread 0.02
  to 0.04 (the forked record). So a pair's difference spreads about 0.13 to 0.25, and over 2,000
  states the gate's standard error is about 0.003 to 0.006. A read that found half of a 0.02 gap
  would pass; one that found a quarter would not be told from none.
- **A forced Option is let go at the next decision unless held**: 73 % of forced Options in 16
  states (the forked record). So every arm is held to its exit, the search's own choice too.
- **The banks' saves are gone.** The one bank on disk is an index and 304 runs with no saves
  (`.cache/bank/`), so step 3 plays a bank anew.
- **The match's draws are not the record's.** `warrior-drawn` plays draws 3 to 8 of the gaps and
  the measuring protocol draws 9 to 14 (`src/evaluation/tournament/cases.ts`), so the bar is read
  on bouts no row was fitted on.

## Where it stands

Not started. The plan as first written fitted one read to what followed, pooled the record's
rows with forced ones, and gated on a test with no threshold. A fresh reader refuted it with the
readings above, and this is the plan rewritten to answer them.

## What done is

The bar is met, or its second outcome, or the failure is reported with what was tried; each step
has landed with its checks and a fresh reader's refutation answered. Then this plan is deleted,
what it found moves into [the approaches](../approaches.md#minds), and its commands into
`AGENTS.md`'s list.

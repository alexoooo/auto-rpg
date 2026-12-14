# The warrior places his feet

**Begun 2026-12-11.** The owner: "I want to improve the way that empty handed warrior fights in
terms of placing feet"; "I want to keep the scope focused"; "first we need to get one thing to work
before we waste time on others"; a fix to balance is developed "beside the existing balance ... to
be able to test old vs new"; "i want simple and general code".

**The order**: four plans, each begun when the one before lands.

1. The cleanup, landed 2026-12-11 (`2366b5648` to `7576b1433`): code only, the hub run zero
   times. It ended with balance in four pieces (sense, step, swing, carry) and nothing dead.
2. [The feet](2026-12-11-foot-placement.md): hub work, read 2026-12-13. The hub reads where the
   feet go, the swing foot drags half as often and he falls half as often.
3. [The push-off](2026-12-11-push-off.md): hub work. The walk vaults, then it pushes off, then it
   is read with a tendon.
4. [The locomotion skills](2026-12-11-locomotion-skills.md): hub work. The run on balance; the run
   cycle goes.

This plan is the second. It is hub work, for the empty-handed warrior alone: the man with both
hands empty, his drills, his looks and his mirror. The other bodies only keep building and passing
the checks. It is built as a second variation of balance beside the old one, held by the task's
fighter, so old and new are read on the same drills. A variation is a record of balance's settings
(`BalanceTuning`): what a task changes is a setting the new record holds and the old does not, so
the old balance and every other body run as they did.

## Where it stands

Its work is done and read (2026-12-13). `balance/feet`, the empty-handed man's second balance,
stubs and falls about half as often as the old balance and fights it even, his Mind pricing his
own walk envelope and stops (`860bca4df`). What it holds, what was tried and did not work, and
what it costs are in [the approaches](../approaches.md#where-the-feet-go); how its faults were
drilled from his bouts, in [the skill recipe](../recipes/skill.md#3-make-it-work-some-of-the-time).
The long form of every reading, and the steps as they stood, are this file at `225b2b4da`.

What the owner said of its targets: a trade of 0.05 a bout for how he moves (2026-12-12); neither
count of trials down is none, each "no worse than the current reading by more than twice the
error" (2026-12-13, "Go ahead"); the stop, its twist and the start land at what they measure after
one attempt at the stop, the eight step rules made one is not this plan's, and the stubs of his
walks back and to the side are recorded (2026-12-13, "yes, go ahead").

## What is left

1. **Quick-start's lean**, a Walk setting the warrior alone holds: it becomes how every walk
   starts if the drills read it no worse for the rogue's and the skeleton's walks, and goes if
   not; either way the setting goes. The skeleton's is read and is no worse
   (`skeleton-walk-square-mxmbcv9d`, its walk cell's 32 trials beside its baseline on
   `860bca4df`, every walk leaning): 32 passed and none down against 30 and 2; a start
   1.267 to 1.072 s (−0.194 ± 0.103) in 0.62 ± 0.30 fewer steps; the first lift 0.054 ±
   0.017 s later, the lean waiting on the weight; stubs, a stop and its twist within their
   errors. The rogue's task the hub will not open until a fighter of
   hers is on the frontier, which is the frontier's own work after this plan: her reading is taken
   then, and until it is the warrior holds `walk/quick-start` as he does.
2. **The Warrior holds `balance/feet`, whatever is in his hands** (the owner, 2026-12-13: "hold
   it always then", a character's config having no way to say empty hands only): made,
   `272fe9739`, 69 of the fingerprint's cases moved, each with a Warrior in it. The inventory
   now lists each body's balance variation, envelopes and stops by thing held (`3c6a86f51`), and
   across this change 24 rows move, all the man's: his walk ahead 2 to 1.7 m/s and back 1.2 to
   0.7 empty-handed, with the sword and with the buckler, ahead 2 to 1.4 with the club; a stop
   is measured empty-handed alone, so holding anything his Mind has no stop of his to read.
   Those envelopes claimed the pace asked; read as the pace he went (`77a242d26`, feet's run
   again `c0c287d1c`) his walk is 1.26 m/s ahead and 0.67 each other way empty-handed, with the
   sword and with the buckler, and 1.07 ahead and 1.06 back with the club: 4 inventory rows,
   53 fingerprint cases moved (every man against woman entrant, the arena's fights with a man,
   the empty mirror at 1.2 m and from 1.8 m, the crowd's two, the crypt's two, the swerve). Its
   run envelope, run again after the task's look (`49826320e`), reads 3.81 m/s ahead for 4,
   0.73 and 0.70 to the sides for 1 and 0.59 back for 0.7; no fingerprint case reads it. That look, of the swerve's strips by a
   fresh agent: looks false, motion false; a deep crouch in every frame of travel, hips back
   and trunk pitched forward, the feet bunched within a foot's length under the hips and both
   flat, no heel landed ahead, no push behind, no lean into the swerve. They are the faults
   the [push-off plan](2026-12-11-push-off.md) works, seen on feet as on push. Its bouts were read empty-handed; holding the club he falls on it from 1.2 m/s
   ahead, and his Mind prices the club on feet's own envelope (1.4 m/s ahead). Every other
   character is as it is, and the old balance stays pickable.

Not in this plan: the frontier's fighters made again on today's code, its own work after this
plan (the owner, 2026-12-12); balance's eight step rules made one, a cleanup after it that is
to change nothing (the owner, 2026-12-13); the walk's crouch, its pace and its ankle, which are
[the push-off's](2026-12-11-push-off.md); the run, which is
[the locomotion skills'](2026-12-11-locomotion-skills.md); a strike that steps into its punch and
bracing, each its own after them. The last look's other faults (a shuffle with the feet together,
feet set on end, a straddle turning, the back step folding, an irregular rhythm) remain: its
look is still no, and the approaches say so.

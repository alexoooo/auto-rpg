# Locomotion skills, after the push-off

**Begun 2026-12-11.** The owner: "i want to have locomotion that works in a fight and also works to
get somewhere fast"; "let's just do the restructure, and then have separate tasks for skills
development"; "first we need to get one thing to work before we waste time on others"; a fix to
balance is developed "beside the existing balance ... to be able to test old vs new"; "yes i want
to fix the balance mess, i want simple and general code"; of a run that replays clips: "that
obviously can't work".

**The order**: four plans, each begun when the one before lands.

1. The cleanup, landed 2026-12-11 (`2366b5648` to `7576b1433`): code only, the hub run zero
   times. It ended with balance in four pieces (sense, step, swing, carry) and nothing dead.
2. [The feet](2026-12-11-foot-placement.md): hub work, read 2026-12-13. The hub reads where the
   feet go, the swing foot drags half as often and he falls half as often.
3. [The push-off](2026-12-11-push-off.md): hub work. The walk vaults, then it pushes off, then it
   is read with a tendon.
4. [The locomotion skills](2026-12-11-locomotion-skills.md): hub work. The run on balance; the run
   cycle goes.

This plan is the fourth, on the push-off's balance and the drill measures the two plans before it
built. Each task below is its own hub task, opened in this order, for the empty-handed warrior
alone: the man with both hands empty, his drills, his looks and his mirror. The other bodies only
keep building and passing the checks. Each task is judged first on the drill measures (minutes),
then a look, then the mirror once at the end, only to show no bout got worse. Its status opens with
whether its fault measurably improved, against its target.

The run goes on with the push-off's balance, a variation beside it, held by the task's fighter, so
the two are read on the same drills.

1. **The run is balance at running speed**: the step rule with a flight between steps, the push-off
   carrying the body off the ground. Today's run replays joint angles blended from people's
   clips, its feet placed by no balance, so it cannot start from a stand, go below 2.75 m/s or stop
   quickly ([the approaches](../approaches.md#starting-and-stopping-the-run)). The walk changes to
   the run at 2 m/s, where people change; one drill per piece (the walk's battery, the run, the
   handover both ways). It is read on the body with the Achilles tendon beside the one without,
   if the push-off's step 4 kept its targets with it. Target: 4 m/s from a stand within 2 s, and a
   stop from it within 1.5 s, none falling. Met, the run cycle (`cycle-run.ts`, `run-cycle.json`), its learned actor and the
   run's own walk go on the owner's word.
2. **Measured numbers from the records**, measured again by the hub when a record changes.

Done when each target is met in the warrior's drills, his mirror shows no bout worse, and one
balance walks and runs.

Not in this plan, and each its own after it, on this balance with nothing added to it: a strike
that steps into its punch, timing its drive to the landing the legs publish or asking the step
itself (`LegsGoal.swing`); and bracing, a skill the Mind picks that lowers, widens and leans the
stance toward a hit it expects (`height`, `footing`, `centre`). What predicts the hit is the Mind's
and the guard's work, not balance's.

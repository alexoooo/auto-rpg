# Locomotion skills, after the push-off

**Begun 2026-12-11.** The owner: "i want to have locomotion that works in a fight and also works to
get somewhere fast"; "let's just do the restructure, and then have separate tasks for skills
development"; "first we need to get one thing to work before we waste time on others"; a fix to
balance is developed "beside the existing balance ... to be able to test old vs new"; "yes i want
to fix the balance mess, i want simple and general code"; of a run that replays clips: "that
obviously can't work".

**The order**: three plans, each begun when the one before lands.

1. The cleanup, landed 2026-12-11 (`2366b5648` to `7576b1433`): code only, the hub run zero
   times. It ended with balance in four pieces (sense, step, swing, carry) and nothing dead.
2. [The push-off](2026-12-11-push-off.md): hub work. The hub's drill measures, then the walk
   vaults, then it pushes off, then it is read with a tendon.
3. [The locomotion skills](2026-12-11-locomotion-skills.md): hub work. The swing foot, one step
   rule, then the run on balance; the run cycle goes.

This plan is the third, on the push-off's balance and its drill measures. Each task below is its
own hub task, opened in this order, for the empty-handed warrior alone: the man with both hands
empty, his drills, his looks and his mirror. The other bodies only keep building and passing the
checks. Each task is judged first on the drill measures (minutes), then a look, then the mirror
once at the end, only to show no bout got worse. Its status opens with whether its fault measurably
improved, against its target.

Tasks 1 to 3 go on with the push-off's balance, a variation beside the old, held by the task's
fighter, so old and new are read on the same drills. Each task changes one of its pieces.

1. **The swing foot stops dragging** (the swing piece): in bouts the warrior stubs 0.82 ± 0.18
   times a bout, every long slide a foot lifted under 1 to 2 cm where its walk asks 5. Why the lift
   falls short is the first reading. Target: no stubs in the walk's drill, the lift at least 5 cm.
2. **One step rule** (the step piece): the eight rules it holds after the restructure
   (`settleStep`, `walkStep`, `transferStep`, `recoveryStep`, `catchStep`, `ownStep`,
   `fallsToStart`, `startingSide`) become one: step where the body must land to go on at the speed
   asked, or to stop (the capture point), so starting, walking, stopping and catching a shove are
   one rule with different targets. A walk follows a stop at no more than 0.5 m/s² now
   (`stops.json`), where a person stops a walk in a step or two; a sidestep's stop yaws about 23°.
   A walk from a stand is 1.2 m/s only from 1.5 s, its first 0.5 s on both feet as the weight
   shifts (`fd8ec9d56`). Target: no more falls than the old balance in its drills, 1.2 m/s within
   two steps of a stand, a walk stopped within two steps, its yaw under 10°. Quick-start's lean, after the cleanup a Walk setting the warrior alone holds,
   becomes how every walk starts if the drills read it no worse for the rogue's and the skeleton's
   walks, and goes if not; either way the setting goes.
3. **The run is balance at running speed**: the step rule with a flight between steps, the push-off
   carrying the body off the ground. Today's run replays joint angles blended from people's
   clips, its feet placed by no balance, so it cannot start from a stand, go below 2.75 m/s or stop
   quickly ([the approaches](../approaches.md#starting-and-stopping-the-run)). The walk changes to
   the run at 2 m/s, where people change; one drill per piece (the walk's battery, the run, the
   handover both ways). It is read on the body with the Achilles tendon beside the one without,
   if the push-off's step 4 kept its targets with it. Target: 4 m/s from a stand within 2 s, and a
   stop from it within 1.5 s, none falling. Met, the run cycle (`cycle-run.ts`, `run-cycle.json`), its learned actor and the
   run's own walk go on the owner's word.
4. **Measured numbers from the records**, measured again by the hub when a record changes.

Done when each target is met in the warrior's drills, his mirror shows no bout worse, and one
balance walks and runs.

Not in this plan, and each its own after it, on this balance with nothing added to it: a strike
that steps into its punch, timing its drive to the landing the legs publish or asking the step
itself (`LegsGoal.swing`); and bracing, a skill the Mind picks that lowers, widens and leans the
stance toward a hit it expects (`height`, `footing`, `centre`). What predicts the hit is the Mind's
and the guard's work, not balance's.

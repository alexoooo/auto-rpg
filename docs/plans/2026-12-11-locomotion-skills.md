# Locomotion skills, after the restructure

**Begun 2026-12-11.** The owner: "i want to have locomotion that works in a fight and also works to
get somewhere fast"; "let's just do the restructure, and then have separate tasks for skills
development"; "first we need to get one thing to work before we waste time on others"; a fix to
balance is developed "beside the existing balance ... to be able to test old vs new".

This plan starts once [the restructure](2026-12-11-locomotion-structure.md) lands. Each piece
below is its own hub task, opened in this order, for the empty-handed warrior alone: the man with
both hands empty, his drills, his looks and his mirror. The other bodies only keep building and
passing the checks. Each task is judged first on direct measures (minutes), then a look, then the
mirror once at the end, only to show no bout got worse. Its status opens with whether its fault
measurably improved, against its target. A fix to balance is a second variation of balance beside
the old, held by the task's fighter, so old and new are read on the same drills.

1. **The hub counts what a person never does in a drill**: in every drill trial, as the lapses
   count them in bouts (`hub/lapses.mjs`): falls with nothing touching, stubs (a foot sliding past
   0.25 m once down), walking backwards when going forwards, twists off the facing at a stop, and
   the swing foot's lift at its middle, in cm. A task is judged by them, and may be judged on a
   named drill, not only its variation's. Built and read for the man first.
2. **The swing foot stops dragging**, in balance: in bouts the warrior stubs 0.82 ± 0.18 times a
   bout, every long slide a foot lifted under 1 to 2 cm where its walk asks 5. Why the lift falls
   short is the first reading. Target: no stubs in the walk's drill, the lift at least 5 cm.
3. **Balance stops as a person does**: a walk follows a stop at no more than 0.5 m/s² now
   (`stops.json`), where a person stops a walk in a step or two; a sidestep's stop yaws about 23°.
   Target: a walk stopped within two steps, its yaw under 10°.
4. **The run starts and stops**: today it cannot start from a stand, go below 2.75 m/s or stop
   quickly. Built as [the approaches](../approaches.md#starting-and-stopping-the-run)' untried
   capture-point stepper that accelerates to the cycle's pace, its learned actor over it. The walk
   changes to the run at 2 m/s, where people change; the run's drill asks paces up to its measured
   top speed (4.0 m/s); one drill per piece (the walk's battery, the run, the handover both ways).
   Target: 4 m/s from a stand within 2 s, and a stop from it within 1.5 s, none falling.
5. **Measured numbers from the records**, measured again by the hub when a record changes.

Done when each target is met in the warrior's drills and his mirror shows no bout worse.

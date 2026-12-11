# Locomotion skills, after the restructure

**Begun 2026-12-11.** The owner: "i want to have locomotion that works in a fight and also works to
get somewhere fast"; "let's just do the restructure, and then have separate tasks for skills
development"; "first we need to get one thing to work before we waste time on others"; a fix to
balance is developed "beside the existing balance ... to be able to test old vs new"; "yes i want
to fix the balance mess, i want simple and general code"; of a run that replays clips: "that
obviously can't work".

This plan starts once [the restructure](2026-12-11-locomotion-structure.md) lands, with balance in
four pieces (sense, step, swing, carry). Each piece below is its own hub task, opened in this order,
for the empty-handed warrior alone: the man with both hands empty, his drills, his looks and his
mirror. The other bodies only keep building and passing the checks. Each task is judged first on
direct measures (minutes), then a look, then the mirror once at the end, only to show no bout got
worse. Its status opens with whether its fault measurably improved, against its target.

Tasks 2 to 5 build one new balance, a second variation beside `balance`, held by the task's
fighter, so old and new are read on the same drills. Each task changes one of its pieces. The old
balance goes on the owner's word once the new one measures better.

1. **The hub counts what a person never does in a drill**: in every drill trial, as the lapses
   count them in bouts (`hub/lapses.mjs`): falls with nothing touching, stubs (a foot sliding past
   0.25 m once down), walking backwards when going forwards, twists off the facing at a stop, the
   swing foot's lift at its middle in cm, the time from a stand to the speed asked, and the ankle's
   share of the legs' positive work. A task is judged by them, and may be judged on a named drill,
   not only its variation's. Built and read for the man first.
2. **The swing foot stops dragging** (the swing piece): in bouts the warrior stubs 0.82 ± 0.18
   times a bout, every long slide a foot lifted under 1 to 2 cm where its walk asks 5. Why the lift
   falls short is the first reading. Target: no stubs in the walk's drill, the lift at least 5 cm.
3. **One step rule** (the step piece): the eight rules it holds after the restructure
   (`settleStep`, `walkStep`, `transferStep`, `recoveryStep`, `catchStep`, `ownStep`,
   `fallsToStart`, `startingSide`) become one: step where the body must land to go on at the speed
   asked, or to stop (the capture point), so starting, walking, stopping and catching a shove are
   one rule with different targets. A walk follows a stop at no more than 0.5 m/s² now
   (`stops.json`), where a person stops a walk in a step or two; a sidestep's stop yaws about 23°.
   Target: no more falls than the old balance in its drills, a walk stopped within two steps, its
   yaw under 10°.
4. **The bearing leg pushes off** (the carry piece): balance holds a constant-height pendulum, its
   ankle doing 4 to 7 % of the positive work against a person's 54 %; it walks crouched, on short
   steps, its hip rising 2 cm over a stance against a person's 4 to 5, and reaches 1.2 m/s only 1.5
   s after it is asked from a stand ([the approaches](../approaches.md#the-walk)). Target: the
   ankle's share at least 40 %, the hip rising 4 cm, 1.2 m/s within two steps of a stand.
5. **The run is balance at running speed**: the step rule with a flight between steps, the push of
   task 4 carrying the body off the ground. Today's run replays joint angles blended from people's
   clips, its feet placed by no balance, so it cannot start from a stand, go below 2.75 m/s or stop
   quickly ([the approaches](../approaches.md#starting-and-stopping-the-run)). The walk changes to
   the run at 2 m/s, where people change; one drill per piece (the walk's battery, the run, the
   handover both ways). Target: 4 m/s from a stand within 2 s, and a stop from it within 1.5 s,
   none falling. Met, the run cycle (`cycle-run.ts`, `run-cycle.json`), its learned actor and the
   run's own walk go on the owner's word.
6. **Measured numbers from the records**, measured again by the hub when a record changes.

Done when each target is met in the warrior's drills, his mirror shows no bout worse, and one
balance walks and runs.

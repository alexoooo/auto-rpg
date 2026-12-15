# Locomotion housekeeping, before the run

**Begun 2026-12-15.** The owner: "land the push-off, do any small foll-wup to prepare for the run
work, and then the run"; "add a plan for all of the locomotion related cleanup work. so what we
want is 3 plans: push-off that is about to land, the housekeeping, and then run"; of the kick the
Warrior held: "it should not be turned on in the configurations -- i haven't ever seen it work,
it's fine to leave it in the game for now (as the basis for future work), but i don't want ot
waste time on this now"; of replaying the presets under today's skill names: "can i just land
both and then replay once?".

**The order**: three plans, each begun when the one before lands. Before them the cleanup landed
2026-12-11 (`2366b5648` to `7576b1433`: balance in four pieces, sense, step, swing, carry) and
the feet were read 2026-12-13 (`balance/feet`, [the approaches](../approaches.md#where-the-feet-go)).

1. The push-off, landed 2026-12-15 on the owner's word (`19c64b2df`): the Warrior holds
   `balance/push` and `walk/upright` ([the approaches](../approaches.md#where-the-feet-go)).
2. [The housekeeping](2026-12-15-locomotion-housekeeping.md): what the landing leaves to be made
   true before the run is worked.
3. [The run](2026-12-11-run.md): hub work. The run on balance; the run cycle goes.

This plan is the second. It adds no skill and changes no way he moves: it makes true what the
push-off's landing leaves untrue, so the run is worked on a Warrior whose Mind and whose measures
are his own. Each step is done through the hub where it plays the game.

## Steps

1. **The Warrior as he now is, measured.** He holds `balance/push` and `walk/upright`
   (`19c64b2df`). and no kick (`15317a75b`, the owner: "it never worked i don't want
   fighters to use it"): `kick/front` stays in the game and pickable, no character holds it.
   Empty-handed in front of a rat or a reptile he is offered a hold and a guard and no walk,
   his punch reaching no body that low, in the Crypt and the arena's reptile fight, until a
   strike that does is his. The table's kick cell, built only for a skill a character holds,
   is no longer read. Read (2026-12-15, three plays of
   1,200, their starting gaps moved 10 µm either way, against the Warrior as he was with the
   kick out of both): the score 0.614, 0.595, 0.590, mean 0.600 ± 0.013; his falls a bout
   0.192 ± 0.005 for the old Warrior's 0.124 ± 0.019, with nothing touching 0.078 ± 0.006; own
   stubs 0.345 ± 0.030. The kick out of both moved the score nowhere (0.599 with it) and took
   a quarter off his falls with nothing touching (0.104). These three plays are the baseline
   the run's bouts are read against.
2. **His Mind prices the body he has.** What it reads to price a fight was measured on
   `balance/feet` and with the kick: the falls, what each Option brings, the walk times
   (`walk/upright` has none: 0.382 s mean on 916 held-out walks, read and not written), his walk
   and run envelopes and stops. Each is measured again by the hub from his own records, written
   where it reads no worse, the inventory's rows named.
3. **A set of bouts that decides is read against three plays of what it changes**: done
   (`b6286a322`). `POST /lapses { …, beside }` finds or plays the baseline's three plays, their
   starting gaps moved 0 and 10 µm either way, and `GET /lapses/<fighter>` reads the set
   against their mean and spread, row by row and paired by play.
4. **A fault is sized in the stored bouts before a mend is built for it**: done (`b6286a322`,
   `ae426ddd2`). `POST /sizes` takes a row's condition as data, runs nothing posted, and
   answers its rate a bout and the falls with nothing touching that follow it against any
   other second; it reads the long double support as the hand count did, to the digit.
5. **Quick-start's lean**, a Walk setting the Warrior alone held and now holds no longer: it
   becomes how every walk starts if the drills read it no worse for the rogue's and the
   skeleton's walks, and goes if not; either way the setting goes. The skeleton's is read and is
   no worse (`skeleton-walk-square-mxmbcv9d`: 32 passed and none down against 30 and 2, a start
   1.267 to 1.072 s). The rogue's is read when the hub opens her task.
6. **The trial trees go.** `.tmp/walk/` holds the push-off's probes; `catchtr` and `bearhold`
   are removed once [the approaches](../approaches.md#where-the-feet-go) hold their readings.
7. **The presets replayed once**, on the owner's word, when the low kick has landed as well:
   every man task's panel names fighters played on skill names since changed, so its fights are
   not read. Then the hub counts on a frontier or a panel only fighters today's game builds, and
   a balance or a walk is judged on its fights both ways.

Done when the Warrior's three plays stand as the run's baseline, his Mind reads his own measures,
the hub reads a set against three, and nothing above is left but the replay waiting on its word.

The push task after the landing (`man-balance-push-mxmiut2u`): the hub read the landed code no
better than the task's best on its cell and asks for it to be taken back; its fights are not
read, its panel naming fighters since renamed. The landing stands on the owner's word and on
its bouts, and nothing is taken back; the task is judged again after step 7's replay.

Not in this plan: the run, which is [its own](2026-12-11-run.md); the kick, which the owner has
set aside; the low kick, which another task works; his falls with nothing touching, whose
readings are in the approaches and which nobody has asked to be worked.

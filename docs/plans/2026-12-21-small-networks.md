# Small networks for the skills that steer by one

**Planned 2026-12-21. Step 1 is done (2026-12-23). Step 2 is in work: the moving punch's own motion has been
read through ([the straight punch](../approaches.md#the-straight-punch)); without its network it deals clearly less, so what
the network adds is being written into the stroke, a piece at a time, on `steers: "drawn"`.** The owner: "storing a neural network as JSON is extremely
wasteful"; "most likely 32bit is too much"; "256^2 weights seems like a bad design (but i'm not
sure what the better one would be...)". The goal is the same skills, landing as well, from a few KB
each in a form a mobile game can ship.

## What is there

| Asset | Network | Weights and biases | Stored |
| --- | --- | --- | --- |
| `straight-punch/moving.bin`, man | 74 > 256 > 256 > 10 | 87,562 | 328 KB |
| `straight-punch/head.bin`, man | 74 > 256 > 256 > 10 | 87,562 | 328 KB |
| `run/run.bin`, man, `travel` and `reference` | 55 > 64 > 64 > 14; 49 > 6 > 12 | 8,654; 384 | 34 KB |

- Each was JSON, 1.8 and 3.1 MB for the punches'. A record's networks are now kept packed and
  gzipped in a `.bin` beside its settings (`src/core/math/learning/stored-networks.ts`,
  `scripts/skill-record-files.mjs`), every number as it was: the weights were 32-bit already. 8 bits
  a weight would take the punch's to 88 KB, so the format alone does not make it small enough.
- The punch's network decides every 1/60 s: about 21 times in a punch of 0.35 s. It adds speeds
  to ten trunk and arm channels, over a stroke authored in code. 65,536 of its weights lie
  between its two hidden layers. Nothing here shows that size was chosen by a reading.
- 42 of its 74 inputs are joint angles and speeds, 20 of them the legs', which it does not steer;
  two more, the arm's length and the standing height, never changed in training.
- The woman's and the skeleton's moving punch have no network: settings alone.

## Decisions

1. **First, whether the network is needed.** The man's punch is read with its network and without
   on the kept moments of its fights, then in bouts. Where the authored stroke lands as well, the
   network goes. Its settings are not searched again without it: its drill has ordered this punch's
   changes backwards ([the straight punch](../approaches.md#the-straight-punch)), so a search on it
   ranks on nothing its fights reward. Where the stroke alone loses, what the network adds is split
   into what is the same in every punch, which goes into the stroke as numbers, and what is left.
2. **Then the smallest thing that does its work**, each candidate copying the network in place on
   the states real bouts reach, then judged on the kept moments, for a copy alone drifts to states it
   never saw. In order:
   - **Gains over the stroke**: each output a weighted sum of the errors that matter (fist to aim,
     fist speed, trunk turn), the weights changing over three or four moments of the punch. It is
     the usual form for a short fast movement about an authored path: 10 outputs, 12 inputs and 4
     moments are 520 numbers with a constant each, and a person can read them.
   - **A small network**: two layers of 16 or 32 on the inputs that matter. 74 > 32 > 32 > 10 is
     3,786 numbers; fewer inputs make it smaller.
   - **A narrow middle**: the two wide layers joined through 8 units, only where the others fail
     and it shows that width matters.
3. **Inputs are dropped by reading**: each group (the legs, the foe's guard, the foe's facing) is
   held at its mean and the landing read; one that moves nothing leaves.
4. **Stored in binary**, one form for every network, read into the arrays the game runs. 32 bits a
   weight now; then 16, then 8 with a scale a row, the fewest that leave the kept moments' damage
   unmoved. The game runs what is stored, so a replay is the same on every machine.
5. **At most 8 KB a skill and body**, under a test that fails past it, as the predictors have.
6. **Judged by the skill, not by the copy's error**: fist speed, life dealt and taken and falls on the
   kept moments, then paired bouts and compute. Each enters as a variation with the default unmoved; what it
   replaces is deleted on the owner's word.

## Steps

1. Done: the binary form, its reader and its writer, every network in place moved to it exactly.
2. The moving punch with and without its network (decision 1), then the head punch.
3. The states of real bouts recorded for the copy, inputs read (decision 3).
4. The candidates of decision 2, smallest first, stopping at the first that lands as well.
5. The run's `travel` network the same way.
6. The size test; the old networks deleted once the owner says so.

The switched punch's repair changes the stroke these networks steer, so it lands first.

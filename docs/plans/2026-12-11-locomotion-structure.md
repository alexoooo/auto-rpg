# Locomotion, one structure

**Begun 2026-12-11.** The owner asked for "a fighting gait (sturdy) and a travel gait (fast)", and
found the work since had "a sprawling number of different concepts (different variations, stance,
etc.)" whose names "are not intuitive". The ask: "i want to rubustly be able to switch from walk to
run, and to be able to have a casual walk and a braced walk. and all of this to be well factored
without duplication." A choice belongs to the fighter: "everything that the fighter selects should
be a skill", and a discrete choice of gait over a continuous height knob ("i think a discrete
choice of gait makes sense").

This plan sets the structure. The [footwork plan](2026-12-07-footwork-and-the-low-attack.md) keeps
its readings and its faults; where its gaits and this structure differ, this one stands.

## Where it stands

Today the locomotion a fighter holds is spread over three skills, which overlap:

- **`stance`** is the balance engine: it carries the centre of mass over the feet and steps to
  catch it, under every action. It is listed as a skill with two variations, `stance` and
  `upright`, fixed when the fighter is built; the Mind never selects it. `upright` carries any walk
  at the body's own height: it passes its drill 32 of 32, and its fighters lost its mirror
  (−0.152 ± 0.032 a bout) throwing from about 4 cm higher.
- **`stance-walk`** is five settings of the balance engine's walk (braced, footwork, quick-start,
  staggered, strides). A fighter may hold several; Move changes between them on the move, and each
  carries its own height (`GAIT_STANCES`), so the Mind already picks height by picking a walk.
- **`walk-run`** walks by its own stride settings on the balance engine below 0.86 m/s, runs on its
  run cycle above, and hands over inside itself. Its drill passes 6 of 32; the misses are at the
  handovers (16 short of the run's entry, 13 at the stop before the slowing-stop probe).

So there are two walks (stance-walk's and walk-run's), a height setting on the engine that the
fighter cannot select, and a handover only one gait has.

## The structure

| Piece | What it is | Who chooses |
| --- | --- | --- |
| **Balance** | the engine that stands, walks and catches whenever a foot bears: today's `stance`, renamed | no one: always on, internal, not a skill |
| **Run cycle** | the engine that runs, with a flight phase: today's run cycle | no one: used above a walk's top speed |
| **Walk** | one skill whose variations are settings records: height, feet, knee, how the stride grows with speed, the arms | the Mind, per move, with the place and the pace |
| **The handover** | walk to run above the walk's top speed, run back to the walk it came from below it; one mechanism for every walk | no one: the pace asked decides |
| **Posture asked** | whichever skill is active asks balance for the posture it needs: a walk record while walking, a strike while striking, a guard while guarding | the skill itself |

What follows from it:

- Braced, staggered, quick-start, footwork and strides become walk records. `upright` stops being a
  balance setting; its height is a walk record's (a casual walk), so the fighter selects it.
- Walk-run's own walk becomes a walk record; walk-run becomes the run.
- A new way of walking is a new record, with no code and no seam. A punch at a body on the ground is
  a strike that lowers itself, not a gait; walking low toward one is a walk record.
- Each concern lives once: balance holds posture, a record says how to step, the run cycle runs, the
  handover switches.

Why two engines and not one: a walk always has a foot bearing, and balance keeps the body over it;
a run flies, and is held up by where each foot lands, stride by stride. One engine for both
(capture-point control extended to flight, or one learned controller) is a research project; one
handover between the two is not.

## The changes, in order

Each is landed on its checks before the next; a change that claims no change shows it on the
fingerprint.

1. **A measure is judged on the files it plays** (`hub/`). Today any commit to main marks every
   running measure "not judged, the code moved past it"; the merge of 2026-12-11 threw away all
   three locomotion tasks' readings. A measure is invalidated only by a change to what it plays.
2. **The structure, with nothing moved**: balance renamed from `stance`; walk records as the walk
   skill's variations; `upright` as a walk record; walk-run's walk as a walk record; the handover
   moved out of walk-run into the shared layer. Each step claims no change and the fingerprint
   shows none, but `upright`'s, whose fighters now select it.
3. **One drill per piece**: balance (standing, pushes, catches); every walk record by the same
   battery; the handover both ways from every walk; the run. A miss names its piece. Today's
   walk-run drill asks one trial to enter, hold, keep its corridor, stop, settle and face, so its
   6 of 32 hides which is short.
4. **Measured numbers from the records**: each record's speed limits, height and stance measured by
   one battery and measured again whenever the record changes; nothing measured is typed into code
   (`GAIT_STANCES` today cannot be measured again; walk-run's copied envelope was stale).
5. **Balance stops as a person does**: a walk now follows a stop cleanly at no more than 0.5 m/s²
   (`assets/skills/locomotion/stops.json`), where a person stops a walk in a step or two. Fixed in
   balance, it mends every walk's stop and the run's handback together.
6. **The handover made robust**: the run's entry and its stop, under drill 3's handover cells.
7. **Sourced bars**: the walk-to-run pace (0.86 m/s now; people change near 2 m/s) and the run's
   top-speed bar (3.6 m/s now) from what people do and what a fighter needs.

## The owner's to decide

- Which of the old walk variations stay: a list of each with its rating gap to the frontier and
  whether it is in development or a lead; the owner names what goes, item by item.
- The run's top-speed bar (change 7).
- The names, once the structure stands: balance, walk, run, and each walk record's.

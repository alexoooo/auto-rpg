# The Rootbound Crypt looks like the concept

**Planned 2026-12-26.** The owner, of the Crypt on a phone and [this concept](2026-12-26-crypt-look.webp): "here is concept art of how
it can look better. But keep in mind this is a concept image, not a one-to-one mapping"; "Opening view zoom is fine"; "We can do 30
fps if 60 is a problem"; "feel free to make use of the art from Arena, for efficiency and development speed"; "Make a plan with clear gates. You will be running it with /goal".

The aim is the concept's light, stone, bones and sharpness, not its poses or its every pixel. The Random Crypt, the generated levels and
the Arena take what they share with it. The camera, the panels and every fight stay as they are.

## The goal

Paste after `/goal`, in auto mode:

```text
Keep working on docs/plans/2026-12-26-crypt-look.md, round after round, without stopping, until every one of its gates passes on one
final commit, two fresh reviewers both pass it, and the plan's closing step is done.
```

It is met when these are shown, all of one commit, each printed after that commit's last change:

1. Every `GATE` line of the four commands below says PASS, on a page built from that commit with nothing uncommitted.
2. Two fresh reviewers' answers in full: yes to all 8 questions, and no mark under 4.
3. `npm run check`, `npm test`, `npm run assets:check` and `npm run build` pass.
4. `git log -p --diff-filter=M -- scripts/crypt-gates.mjs` shows no limit, patch, camera or page changed.

Then the closing step is committed, its checks pass, `git status --short` is empty and nothing the work started still runs.

A route that fails is not a stop: another is taken. No step waits for the owner.

## The gates

[`scripts/crypt-gates.mjs`](../../scripts/crypt-gates.mjs) was written and run before the work, and the work does not edit it. If it
crashes, only the crash is mended, and the change is shown.

```bash
G="node scripts/crypt-gates.mjs"
$G build --site .tmp/crypt-look/site     # after each change
$G look  --site .tmp/crypt-look/site     # one minute
$G pages --site .tmp/crypt-look/site     # two minutes
$G cost  --site .tmp/crypt-look/site     # a minute and a half, nothing else running
$G files
```

| Gate | It passes when | At `f92e3b243` |
| --- | --- | --- |
| `concept` | the concept itself is within the limits of `look` | PASS |
| `look` | the room, from the concept's camera and without its fighters, is within the five limits below | FAIL, 4 of 5 out |
| `sharp` | the canvas draws 2 pixels to a CSS pixel on a phone | FAIL, 1 |
| `errors` | no level, size or view logs an error | PASS |
| `cost` | on this laptop the graphics chip takes at most 25 ms a frame, and 30 frames a second are drawn: the Crypt on phone and desktop, the Random Crypt and the Arena on a phone | PASS, 7.6 to 11.1 ms |
| `fights unchanged` | the plan's commits touch only drawing, art, documents and tests, and the chamber a fight is fought in is the same | no commits yet |
| `art` | all art is at most 35,000,000 bytes, the ceiling not raised | PASS, 668,405 left |

| Reading | Limits | Concept | `f92e3b243` |
| --- | --- | --- | --- |
| The floor by the fire over the far floor: the fire lights the room | 2.5-8 | 4.2 | 2.2 |
| Red over blue by the fire: its light is warm | 1.6-3 | 2.05 | 1.21 |
| Detail of the floor: it is stone, and sharp | 3-9 | 4.4 | 2.9 |
| Light of the floor: it is dark, and can be seen | 30-75 | 52 | 86 |
| Share of the frame burnt out | at most .02 | .001 | 0 |

These catch a room that is flat, grey, blurred or too dark. They do not say that it is good: the review does.

### The review

Two fresh agents, not forks, each get only this brief, the concept and the pictures in `.tmp/crypt-look/look/`: no plan, no readings, no
word of what was done. The pictures before the work, `.tmp/crypt-look/before/`, are given for question 8 alone.

> Here is a concept picture and screenshots of a game made to look like it. Open every picture. Ignore the panels and the poses: the game
> moves, the concept is painted. Answer each question yes or no, with what you saw and in which picture. "Nearly" is a no.
>
> 1. Does the fire light the room: a warm pool on the wall and floor by it, falling off into a dark, still readable room?
> 2. Does the floor by the fire shine as worn or damp stone does, in broken streaks and not as a flat white patch?
> 3. Is the floor large, worn, cracked slabs with thin, dirty joints, sharp close up, with no pattern seen to repeat?
> 4. Are the walls cut stone with depth: an arched recess, separate blocks, worn edges, and rubble at the foot?
> 5. Is the fire a flame in an iron basket, not a flame hanging in the air?
> 6. Do the hero and the skeletons stand out from the floor at a glance, and stand on it and not over it?
> 7. Is every picture free of faults: gaps, floating or inside-out stone, black or white patches, smears, jagged edges?
> 8. Do the Random Crypt, the generated level and the Arena look the same as before or better?
>
> Then mark the four close-ups `pair-fire`, `pair-floor`, `pair-corner` and `pair-skeleton` from 1 to 5; the concept is on the left. 5: as
> good. 4: plainly the same quality of work, for a game that moves. 3: a decent game, but clearly plainer. 2: roughly made. 1: broken.
> For each, name the three differences that matter most.

`pair-hero` is looked at but not marked: he keeps his model. No review is asked again on pictures that have not changed, and every review
is kept in `.tmp/crypt-look/reviews.md`, the bad ones too.

## What was read before the plan

- **The blur is one setting.** The Crypt and the Arena draw one pixel to a CSS pixel; `canvasScaling`
  ([scene-profile.ts](../../src/app/browser/render/scene-profile.ts)) is what the other screens use. At 2.2 a frame took 13.5 ms for 7.4.
- **The room is lit by its fill, not its fire**: a cool ambient light, the sky's reflection and a lantern that follows the hero
  (`REFERENCE_LIGHT`, [lighting.ts](../../src/app/browser/dungeon/lighting.ts)).
- **The slabs are small and their corners round**, .4 to .7 m by .5 to 1 m (`flagstone`,
  [crypt_geometry.py](../../scripts/dungeon/crypt_geometry.py)); the concept's are about twice that, square, with thin joints. Their stone
  is smoothed noise. The Arena's slab maps are scanned rock and already delivered, so using them adds no bytes.
- **The bones have no texture**, one colour and soft vertex tints ([skeleton-skin.ts](../../src/app/browser/render/skeleton-skin.ts)).
- **The hero is good already** close up; light and sharpness are what he lacks.
- **Faults to mend on the way:** a white crescent under the flame; cracks like black wire on the slabs; flat black gaps where wall meets floor.
- **From the Arena's room:** scanned stone beats made stone; real bevels beat painted edges; a baked light beats many live ones; and when a
  close-up stays at 3, more of the same does not raise it.

## Steps

**Begin from the Arena's art.** Its slab and rock scans and their delivered maps, its moss, flame, contact shade, bevelled-stone and
arch builders and its Cycles bake (`scripts/forge/`, `assets/art/environment/forge/`) are used as they are where they fit, and turned into
shared code where the Crypt needs them a little different. New stone or a new builder is made only where a close-up shows the Arena's falls
short.

Each lands on main with its checks and leaves the game looking better. Every commit carries the line `Plan: crypt-look`. The pictures before
are kept first, in `.tmp/crypt-look/before/`; `npm run clean` is not run until the end.

1. **Sharp and grounded.** `canvasScaling`, at most 2, on every screen, the Arena's too; the Arena's contact shade under the Crypt's
   fighters. The setup's Reduced quality stays. *Done when `sharp`, `errors` and `cost` pass.*
2. **The light.** The fill, the reflection and the lantern go down to what keeps the dark side readable; the fires become the key, warm, with
   their shadows; the floor near them shines. The hero never walks into black. The Random Crypt follows by the same rules. *Done when the
   light and warmth readings of `look` pass.*
3. **The floor.** Large square slabs of the scanned stone, each its own turn and shade, chipped edges, a few real cracks, thin joints with a
   little moss, within a centimetre of the collision floor as now; damp by the fires. The kit's paving takes the same stone. *Done when
   `look` passes whole.*
4. **The walls and the fire.** Deep arches, blocks with bevelled, broken edges, a stepped plinth, rubble; an iron basket on a foot, its coals
   and flame in it. Then the fires' steady light baked by Cycles as a small map of light alone over the tiled stone, which costs few bytes
   and keeps the floor's live shine. The fog, the opening door and the cut-away near walls, whose cut faces must be lit, keep working from
   every side. Art stays within its solids. *Done when `pages` shows no gap or black face at any turn.*
5. **The bones.** One aged-bone texture for the skeleton: cracks, stains, dark in the hollows and between the ribs, brighter on the worn
   edges. The Arena's skeletons take it too.
6. **The review.** Both reviewers, then mend what they name, most serious first, and ask again. **Where two rounds do not raise a mark, the way
   is changed, not the numbers:** more real shape, another scan, a CC0 or sculpted model, or the light itself.

**Closing**, once every gate and both reviewers pass on one commit: a fight watched to its end on a phone's size and a desktop's;
[the Crypt's art](../art/crypt.md) and [the architecture](../architecture.md) brought up to date; this plan, its picture,
`scripts/crypt-gates.mjs` and `.tmp/crypt-look/` deleted, the reviews and a before-and-after picture kept in `.tmp/crypt-look-report/`;
the checks run again; and a report that names what still falls short.

## Rules

- No push and no branch; the owner publishes. Port 5180 is the owner's.
- No level or screen is a special case, and no light or stone is there for a gate's patch alone.
- A download is CC0 or as free, its licence and hash recorded.
- Not in this plan: the hero's model, the panels, the camera, the chamber's shape and its solids, sound.

# The Arena's room looks like the concept

**Planned 2026-12-25.** The owner, of a screenshot of the Arena and [this concept](2026-12-25-arena-room.webp): "this is a concept
of better graphics/art ... is it possible to achieve this?"; of this plan: "it will be used for '/goal' so please give it well
defined gates". On screens, earlier: "it makes no sense for one screen to have a totally different UI that the rest of the game".

The Arena and the crowd fight stand in one room (`buildArena`, [scene.ts](../../src/app/browser/arena/scene.ts)), so both get this
one, on desktop and on phones. The concept is a painting: its mood, its stone and its room are the aim, not its every pixel. The
Dungeon keeps its look and shares the fire's code. No fight changes: nothing a bout is computed from is touched.

## The goal

Paste after `/goal`, in auto mode:

```text
Carry out docs/plans/2026-12-25-arena-room.md to its end without stopping to ask me. Met when the conversation shows, for one
final commit: every GATE line of scripts/room-gates.mjs PASS, its limits unchanged; a fresh reviewer's 12 yeses; check, build and
tests passing; and then the plan's closing step done. Stop after 80 turns and report what still fails.
```

What is shown, all printed by commands run after the final commit's last change:

1. `git status --short` empty and `git rev-parse HEAD`; then `node scripts/room-gates.mjs build --site .tmp/arena-room/site`, whose
   printed commit is that one, "with changes not committed" nowhere; then `look`, `sight`, `cost` and `files` with the plan's
   arguments, on that page, each GATE line of them PASS: concept, look, fighters, errors, sight, cost arena, cost crowd,
   cost phone, fights unchanged, art.
2. A fresh reviewing agent, given only the plan's review brief and the pictures, answers yes to all 12 of its questions, its
   answers pasted in full, each with what it saw.
3. `npm run check`, `npm run assets:check` and `npm run build` exit 0, and `npm test` reports 0 failures.
4. `git log -p --diff-filter=M -- scripts/room-gates.mjs` prints nothing, or only a shown and explained mend of a crash; no limit,
   camera, part or check in it was ever changed.

Then the closing step (step 5) is done and committed, `npm test` has 0 failures again, no server or browser of the work's runs, and
`git status --short` is empty. If one route fails, another is taken.

## The gates

[`scripts/room-gates.mjs`](../../scripts/room-gates.mjs) measures; it was written and read before the work, and the work does not
edit it. If it is truly broken (it crashes, or fails the concept itself), mend only that, say so, and show the diff.

```bash
G="node scripts/room-gates.mjs"
$G build --site .tmp/arena-room/base                                        # once, before the first change
$G look  --site .tmp/arena-room/base --out .tmp/arena-room/before           # once: the pictures before
$G build --site .tmp/arena-room/site                                        # after each change: its art and its page
$G look  --site .tmp/arena-room/site                                        # a minute
$G sight --site .tmp/arena-room/site                                        # a minute
$G cost  --site .tmp/arena-room/site --base .tmp/arena-room/base            # a minute and a half, nothing else running
$G files
```

| Gate | It passes when | At `d3d1065b2` |
| --- | --- | --- |
| `concept` | the concept's own picture is within the limits of `look`, so the limits are the concept's | PASS |
| `look` | the room, without its fighters, from the concept's camera, is within all ten limits below | FAIL, 7 of 10 out |
| `fighters` | their mean light is 42 to 110 of 255, and at most 1% of them is burnt out | PASS |
| `errors` | no page logs an error in the Arena, the court, Tactical, the crowd fight or the Dungeon | PASS |
| `sight` | in the Arena and the crowd fight, all round, near and far, high and low, no part of the room stands before a fighter's head or hips | FAIL: the crowd's hook has no `puppets` to read |
| `cost arena`, `crowd`, `phone` | a frame costs at most 1.3, 1.3 and 1.2 times the base's | the base against itself reads 0.98 to 1.09 |
| `fights unchanged` | the plan's commits touch only the browser's code, the art, its scripts, documents and tests; it lists later commits not marked as the plan's, which must be another's work | no commits yet |
| `art` | all art is at most 35,000,000 bytes, the ceiling is not raised, and the five old stone maps are gone | FAIL |

| Reading of the concept's frame | Limits | Concept | `d3d1065b2` |
| --- | --- | --- | --- |
| Behind the ring: light, warmth (red over blue), detail | 18-55, 1.5-3, 1.8-9 | 35, 2.28, 3.1 | 18, 1.29, 0.2 |
| The low wall: light, warmth | 14-70, 1.2-3 | 32, 1.99 | 23, 0.88 |
| The near floor: light, warmth, detail, brightest hundredth | 32-65, 1.2-1.9, 4.5-12, at most 170 | 46, 1.45, 6.6, 95 | 50, 0.91, 1.7, 72 |
| The firelit floor against the floor beside it | 1.15-4 | 1.25 | 0.81 |

A reading is a floor, not the aim: numbers can be met by an ugly picture, so the review below decides.

### The review

A fresh agent, not a fork, gets this brief and nothing else: no plan, no readings, no word on what was done. It is told to look
for what is wrong. Its pictures: the concept, and from `.tmp/arena-room/look/` all twelve, with `before/dungeon-desktop.png`.

> Here is a concept picture and screenshots of a game made to look like it. Open every picture. Answer each question yes or no,
> with what you saw and in which picture. Look for reasons to say no; "nearly" is a no.
>
> 1. Does a tall stone arcade (arches on pillars) stand behind the low wall, all along it, its stone fading into the dark
>    above the arches, with no bare gap between wall and arcade?
> 2. Do red cloth banners with a gold emblem hang between arches, whole and readable?
> 3. Are there barred openings glowing red in the low wall?
> 4. Do the fires stand in carved stone braziers, not plain cylinders?
> 5. Is the floor dark, worn, cracked stone slabs, sharp close up, with no blur and no pattern seen to repeat?
> 6. Do the brass rings, spokes and star look like old metal set into the stone, not lines drawn on it?
> 7. Does each fire in sight throw warm light on the wall by it, and a glowing streak on the floor before it?
> 8. Do the fighters stand out from the room at a glance, with shadows that hold their feet to the floor?
> 9. Is every picture free of faults: gaps, inside-out or floating stone, flat white or flat orange weapons, burnt-out patches?
> 10. On the phone pictures, are the fighters, the life bars and the bar at the top as easy to see as on the desktop one?
> 11. Is the crowd fight in the same room as the Arena, as well lit?
> 12. Does the Dungeon look the same as before or better?

A no is mended and a new agent asked, all twelve again, on the new pictures.

## What was read before the plan

- **Light alone goes far.** With the sky and its reflections turned down and a light at each of the eight fires, today's room at
  once had warm pools and streaks on the floor (floor warmth 1.77). Eight lights cost about what two do on this machine's Intel
  graphics.
- **A `StandardMaterial` burns out under fire lights.** For it a light fades evenly out to its range, where for a `PBRMaterial` it
  falls by the square, so a light strong enough for the stone is far too strong for it. The floor's joints (`forge.mortar`) and
  what a fighter carries (`drawCarried`, [body-shapes.ts](../../src/app/browser/render/body-shapes.ts)) turned flat yellow and
  white. The swords and clubs are flat white and orange already today.
- **The low wall is drawn inside out.** `dressForgeRoom` copies the kit's triangles wound the other way from Babylon's own
  (`mesh.sideOrientation`), so one sees each block's far face, and the banners behind the wall as red patches. Turned round, the
  wall is whole and the patches are gone.
- **The stone is soft at its source**: `stone-color.png` is smoothed noise (`textures`,
  [build-assets.py](../../scripts/forge/build-assets.py)). The crypt's slate (`stone-source.png`, `crypt_surfaces.py`) is not.
- **Of the forge kit only `masonry` is drawn.** The rest of it, 1.08 MB delivered, and the seven forge maps, 3.69 MB, are there to
  be replaced; the ceiling leaves 1.65 MB besides.
- **The crowd fight's page** never calls `burn` or `updateRoomOcclusion`: its fires stand still and its near wall stays in the
  way.
- **How high one sees:** up to about 12 m on the wall behind the ring, in Side and on a tall phone. The arcade fades into the dark
  before that; it has no hard top edge against black.
- **Where the camera goes:** 16 m from the fighters, so 3 m and more outside the low wall, and at any height.

## Steps, in order

Each is landed on main with its checks, and leaves the game looking better than before it. Every commit carries the line `Plan:
arena-room`, which `files` finds them by. Never run `npm run clean` before the end: it deletes `.tmp/arena-room/base`.

### 1. The light

- **One burning-lights piece for both games** in `src/app/browser/render/`: the flames, a light at each, their flicker, and the
  `ClusteredLightContainer` with its fall-back to the nearest lights, taken out of `lightDungeon`
  ([lighting.ts](../../src/app/browser/dungeon/lighting.ts)) and used by it and by `dressForgeRoom`. A clustered container counts
  as one light, so a fighter's skin takes all eight fires with its materials as they are. It calls `orthographicLightProxy` first,
  as the Dungeon does: the Arena's Isometric camera is orthographic too.
- **The crowd fight burns its fires** and clears its near wall as the Arena does, by the same calls, and its console hook
  (`__crowd`) gives its `puppets`, as `__arena` does.
- **The room reflects itself, not a clear sky.** First choice: a `ReflectionProbe` drawn once when the room is dressed, filtered
  by `HDRFiltering`, so no file is added. If its metal or its cost is poor, a dark interior from Poly Haven (CC0) at 1k in place
  of the sky, through `radiance.mjs cap`. The Dungeon keeps `env.hdr`. Tactical draws no render targets (`renderTargetsEnabled`),
  so a page opened in it must neither wait for the probe nor keep an empty one when it goes back to World.
- **One soft key from above** stays (`sun`), the only light that casts shadows, dimmer than the fires on the floor beside them.
  The sky's fill goes down to what keeps a dark side readable.
- **Every surface in the room is PBR**: the joints, and what fighters carry, as metal and as wood. The Dungeon, the Lab and
  Tactical draw them too: look at each.
- **The low wall is turned the right way out.**
- **Done when** `sight` passes, `look` passes on the near floor's light, warmth and brightest and on the firelit floor, `fighters`
  and `errors` pass, and the Dungeon's picture is as it was.

### 2. The floor

- **Built in Blender**, not in `paveForge`: slabs in today's rings (`radii`, `counts`) with chipped edges, cracks and small steps,
  by the crypt's helpers (`crypt_stone.slab`), within 1 cm of the collision floor as the crypt's are. The brass rings, spokes and
  star are strips let into grooves, worn, at today's radii.
- **The slate** is made from `stone-source.png` as `crypt_surfaces.py` makes the crypt's, with its shine varied: worn,
  near-polished patches carry the fires' streaks. Each slab takes its own turn, offset and shade, so nothing repeats. A little
  moss in the joints near the wall.
- **Real mirror reflections are not needed for any gate.** Do not build them.
- **Done when** `look` passes on every floor reading and the floor questions, 5 and 6, get a yes.

### 3. The room

- **New pieces in the forge kit**, by [build-assets.py](../../scripts/forge/build-assets.py), which drops the pieces nothing
  draws: an arcade bay (two pillars with base and capital, an arch, the wall behind it), a wall band above it that goes dark with
  height, a coping, a grate, a carved brazier with its bowl, and a banner with folds, a torn hem and a gold emblem.
- **Where they stand:** the bays ring the low wall from outside it, whole bays all the way round. Banners hang between bays, seen
  over the low wall. Grates are set in the low wall between braziers, embers glowing behind the bars.
- **Within the solids.** The arcade is outside the ring, out of reach, and adds no collider: its placements are not `solid`, as
  the banners' are not. Brazier, grate and coping stay inside the colliders of the posts and the wall
  ([solids.ts](../../src/game/arena/solids.ts), unchanged). `validateVisualColliderPairs` reads only that the two overlap: it is
  made to refuse a visual that stands out of its collider.
- **A bay the camera is behind is not drawn.** One rule: a bay shows while the camera is on its inner side. `updateOcclusion` goes
  on keeping the low wall out of the way.
- **Cheap to draw:** instances of a few meshes (`createInstance`; `sight` cannot see thin instances), sharing the floor's slate
  and one brass. The art no longer drawn leaves the kit, the catalog and `assets/art/environment/forge/`.
- **Done when** `look`, `sight`, `errors` and `art` pass whole.

### 4. The finish

In this order, each kept only if `cost` still passes and the picture is better with it:

1. The fighters' outlines thinner and dimmer (`sideHighlights`); the life bars tell the sides apart.
2. A grade of the Arena's own, warmer, with deeper corners, beside `GRADE` ([post.ts](../../src/app/browser/render/post.ts)),
   which the Dungeon's levels use and which stays.
3. Glow round each flame, thin smoke and a few embers, in the shared fire, still while the page is paused.
4. Dark where stone meets stone, baked into the pieces' vertex colours; screen-space shade (`SSAO2RenderingPipeline`, as the
   Dungeon has it) only on top of that.
5. Shadows under the crowd's fighters, which cast none today, from the key light as in the Arena.

Whatever costs too much is left out, for every screen alike, and named in the report; the limit does not move.

- **Done when** every gate passes on one commit.

### 5. The review, and closing

- The review above, until twelve yeses. Then every gate and check once more on that commit, printed.
- Look at a bout to its end on the page itself, on the desktop size and both phone sizes, and at the setup screen: no pop, flicker
  or gap.
- **Documents:** [the forge kit's README](../../assets/forge/README.md), [the architecture](../architecture.md) where it speaks of
  the room, and [the traps](../traps.md): the `StandardMaterial` under point lights, and the kit's winding.
- **Deleted:** this plan, its picture, `scripts/room-gates.mjs` and `.tmp/arena-room/`. Not `.tmp` work that is not this plan's.
- **The report** names what was left out and why, and shows the Arena before and after.

## Rules of the work

- `AGENTS.md` holds: commit on main, no push, no branch; port 5180 is the owner's; the gates' ports are 5196, 5197 and 9337.
- No level, matchup or screen is a special case; the room is one, and what is in it is data.
- Never pass a gate by aiming at its measured parts: no light, stone or colour is there for a part of the frame alone.
- An image made by an image model has its prompt recorded beside it, as the crypt's have; a download is CC0 or as free, its
  licence and hash recorded.
- A command that is refused is said once, and another way to the same end is found within the rules.

## Not in this plan

New fighters' skins, true mirror floors, the Lab and Character Lab, sound, and any change to the ring's size or its solids.

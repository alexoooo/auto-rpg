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
Keep working on the Arena room in docs/plans/2026-12-25-arena-room.md, round after round, without stopping, until all of its gates
pass on one final commit, two fresh reviewers both pass it, and the plan's closing step is done.
```

What is shown, all printed by commands run after the final commit's last change:

1. `git status --short` empty and `git rev-parse HEAD`; then `node scripts/room-gates.mjs build --site .tmp/arena-room/site`,
   whose printed commit is that one, "with changes not committed" nowhere; then `look`, `sight`, `cost` and `files` with the
   plan's arguments, on that page, each GATE line of them PASS: concept, look, fighters, errors, sight, cost arena, cost crowd,
   cost phone, fights unchanged, art.
2. Two fresh reviewing agents, each given only the plan's review brief and the pictures, each answer yes to all 12 questions and
   mark all six close-ups 4 or 5. Their answers are pasted in full, and so are those of every review before it.
3. `npm run check`, `npm run assets:check` and `npm run build` exit 0, and `npm test` reports 0 failures.
4. Where only `look` or `fighters` still fails and both reviewers pass the pictures, that gate counts as passed: the limit stays,
   and the report says so. `cost phone` counts as passed at about the 1.21 it read on 3b0b77766 (the owner, 2026-12-25: "i think
   what we have on the "phone" is fine. i didn't set these limits"): it is still timed and its reading reported, and a clearly
   slower one is not covered. No other gate has either way out.
5. `git log -p --diff-filter=M -- scripts/room-gates.mjs` prints nothing, or only a shown and explained mend of a crash; no limit,
   camera, part or check in it was ever changed.

Then the closing step (step 5) is done and committed, `npm test` has 0 failures again, no server or browser of the work's runs,
and `git status --short` is empty. If one route fails, another is taken.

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
$G cost  --site .tmp/arena-room/site --base .tmp/arena-room/base            # two minutes, nothing else running
$G files
```

| Gate | It passes when | At `d3d1065b2` |
| --- | --- | --- |
| `concept` | the concept's own picture is within the limits of `look`, so the limits are the concept's | PASS |
| `look` | the room, without its fighters, from the concept's camera, is within the four limits below | FAIL, 3 of 4 out |
| `fighters` | their mean light is 42 to 110 of 255, and at most 1% of them is burnt out | PASS |
| `errors` | no page logs an error in the Arena, the court, Tactical, the crowd fight or the Dungeon | PASS |
| `sight` | in the Arena and the crowd fight, all round, near and far, high and low, no part of the room stands before a fighter's head or hips | FAIL: from outside the ring and low, a brazier's post hides the fighters in 4 looks of 63; the crowd's hook has no `puppets` to read |
| `cost arena`, `crowd`, `phone` | a frame costs at most 1.3, 1.3 and 1.2 times the base's, the Arena's from afar; a near thing is measured again and all its runs count | the base against itself reads 0.89 to 1.09 |
| `fights unchanged` | the plan's commits touch only the browser's code, the art, its scripts, documents and tests; it lists later commits not marked as the plan's, which must be another's work | no commits yet |
| `art` | all art is at most 35,000,000 bytes, the ceiling is not raised, and the five old stone maps are gone | FAIL |

| Reading of the concept's frame | Limits | Concept | `d3d1065b2` | [Mock-up](2026-12-25-arena-room-mockup.webp) |
| --- | --- | --- | --- | --- |
| Detail behind the ring: there is a room | 1.5-12 | 3.1 | 0.2 | 6.0 |
| Detail of the near floor: it is sharp | 4-14 | 6.6 | 1.7 | 6.7 |
| Warmth of the frame, red over blue | 1.3-2.4 | 1.67 | 1.03 | 1.77 |
| Share of the frame burnt out | at most 0.02 | 0.001 | 0 | 0.002 |

The fight, its moment and the flames are the same in every run, and three runs of one page read within 1.5% of each other. The
other readings printed are for the eye and gate nothing. **These numbers do not say that the room is good:** the mock-up, an
hour's rough work, passes all four. They catch a room that is missing, blurred, grey or burnt out. The review says whether it is
good.

### The review

Two fresh agents, not forks, each get this brief and nothing else: no plan, no readings, no word on what was done or of the other.
Their pictures: the concept; the [mock-up](2026-12-25-arena-room-mockup.webp); and from `.tmp/arena-room/look/` the six `pair-*`
close-ups, `concept-view.png` and the eight pages, with `before/dungeon-desktop.jpg`.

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
>
> Then mark each of the six close-ups from 1 to 5. The concept is on the left, the game on the right. Mark the craft: the shapes, the
> stone, the light on it, the wear. The game need not copy the concept, but must be as well made. 5: as good. 4: plainly the same
> quality of work, with small differences. 3: a decent game, but clearly plainer. 2: the mock-up you were given, all of which is a 2:
> right things in right places, roughly made. 1: missing or broken. For each, name the three differences that matter most.

A pass is twelve yeses and no mark under 4, from both. Anything less is mended first: no review is asked again on pictures that
have not changed, and every review is pasted, the bad ones too.

## What was read before the plan

- **The layout is easy, the craft is not.** A mock-up put into the page in an hour (scanned stone, arches of flat quads, turned
  braziers, three fires that light) already has the concept's layout, its warmth and its streaks. What it lacks is the concept's
  craft: thick carved pillars and capitals, large dressed blocks, bright edges beside dark recesses, worn brass that catches
  light, a calm grey floor. That is where the work goes.
- **Scanned stone beats made stone.** The mock-up's comes from Poly Haven (CC0), which has slate floors, block walls and paving by
  the dozen, and `scripts/dungeon/fetch-textures.mjs` fetches and registers a set. Its `stone_wall_04` has stones too small for
  this room and its `slate_floor` is too purple and too glossy: choose others, or grade them.
- **The mock-up costs 1.34 times today's frame**, nothing in it made cheap: 34.5 ms against 25.8 at the concept's frame.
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
- **The low wall is turned the right way out**, and a brazier between the camera and a fighter is hidden as a wall section is.
- **Done when** `sight` passes, `look` passes on warmth and burnt out, a streak lies before each fire in sight, `fighters` and
  `errors` pass, and the Dungeon's picture is as it was.

### 2. The whole room, roughly

The mock-up's level, but in the game and by the rules, so that the owner sees the room early.

- **The room is one sector, eight times over**: a brazier, the low wall with its coping and a grate, three bays of the arcade, a
  banner, and the floor before them. What is made once, well, is good all the way round.
- **New pieces in the forge kit**, by [build-assets.py](../../scripts/forge/build-assets.py) with the crypt's helpers
  (`crypt_geometry.py`, `crypt_stone.py`), which drops the pieces nothing draws. The floor's slabs are built there too and not in
  `paveForge`, in today's rings (`radii`, `counts`), within 1 cm of the collision floor as the crypt's are.
- **The stone is scanned**, two or three CC0 sets for wall, trim and floor, chosen by looking at them under the room's own light.
  The old maps and the dropped pieces make 4.8 MB of room for them under the ceiling, with the 1.65 MB left.
- **Within the solids.** The arcade is outside the ring, out of reach, and adds no collider: its placements are not `solid`, as
  the banners' are not. Brazier, grate and coping stay inside the colliders of the posts and the wall
  ([solids.ts](../../src/game/arena/solids.ts), unchanged). `validateVisualColliderPairs` reads only that the two overlap: it is
  made to refuse a visual that stands out of its collider.
- **A bay the camera is behind is not drawn.** One rule: a bay shows while the camera is on its inner side. `updateOcclusion` goes
  on keeping the low wall out of the way, and from step 1 on a brazier too, with its bowl and its flame but not its light.
- **Cheap to draw:** instances of a few meshes (`createInstance`; `sight` cannot see thin instances), and few materials.
- **Done when** `look`, `sight`, `errors` and `art` pass, and one reviewer answers the twelve questions; what it says no to is the
  list for step 3.

### 3. The craft, one close-up at a time

This is most of the work. Take the six close-ups in this order: arcade, brazier, near floor, star floor, low wall, banner. For
each:

1. Look at its pair, concept and game, at full size, and write down the three differences that matter most.
2. Mend those in the kit, the stone or the light, build, and look at the pair again.
3. After every two or three rounds ask one fresh reviewer for its mark. Go on to the next at 4.
4. **If three rounds do not raise a mark, change the way, not the numbers:** more real shape in place of a normal map, another
   scanned set, a sculpted or CC0 model in place of a scripted one, light baked into the vertices, or the light itself.

What to aim at:

- **Arcade:** pillars that stand well out of the wall, with base, capital and moulding; an arch of separate wedge stones; blocks
  0.4 to 0.7 m long with broken corners; edges the fire catches and recesses that go near black. It fades into the dark as it
  rises.
- **Brazier:** a carved foot, shaft and wide rim in one worn stone, coals and flame seated in the bowl, soot at the lip. The flame
  has a near-white core, torn edges and thin tongues, where today's is one soft orange shape.
- **Floor:** calm, dark grey, cracked slabs, each with its own turn, offset and shade so nothing repeats; a satin shine, so the
  fires' streaks are broken and warm and not white mirrors; a little moss in the joints near the wall. True mirror reflections are
  not needed.
- **Brass:** strips let into grooves, dull and dark where worn, bright where the fire meets them, at today's radii.
- **Low wall:** big blocks under a heavy coping; iron bars with depth, embers glowing behind them and on the stone about them.
- **Banner:** heavy cloth with real folds, a torn hem, dark at its edges, the gold emblem woven and not flat.

- **Done when** one fresh reviewer marks all six at 4 or more on one commit.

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

- The review above, until both reviewers pass it. Then every gate and check once more on that commit, printed.
- Look at a bout to its end on the page itself, on the desktop size and both phone sizes, and at the setup screen: no pop, flicker
  or gap.
- **Documents:** [the forge kit's README](../../assets/forge/README.md), [the architecture](../architecture.md) where it speaks of
  the room, and [the traps](../traps.md): the `StandardMaterial` under point lights, and the kit's winding.
- **Deleted:** this plan, its two pictures, `scripts/room-gates.mjs` and `.tmp/arena-room/`. Not `.tmp` work that is not this
  plan's.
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

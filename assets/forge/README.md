# The Forge

The Arena's room: a ring of stone arches in the dark, eight fires in stone braziers before them, and a floor of cracked slabs
inlaid with brass. `scripts/forge/` makes all of it, the same each time from the same seeds; the results are in
`assets/art/environment/forge/`:

- `room.glb`: an eighth of the ring's walls, and a brazier. The game stands it, partly mirrored, round the whole ring
  (`src/app/browser/arena/forge-room.ts`).
- `arcade-light.png`, `parapet-light.png`: the light on those walls, stone, fire and shadow in one. The fires never move, so
  Cycles traces their light once and the game draws the maps unlit. sRGB, at full strength for `brightest`
  (`scripts/forge/build-assets.py`, and `BRIGHTEST` in `src/app/browser/arena/forge-assets.ts`).
- `floor.glb` with the `slab-` and `bronze-` maps: the floor, lit in the game, so that the fires' streaks move with the eye.
  Colour maps are sRGB; normal and packed (occlusion, roughness, metalness) maps are linear.
- `moss.png`: the moss in the floor's joints, thinned out by its alpha.

What stands in the ring stays inside the solids that stop a body there (`src/game/arena/solids.ts`); the page refuses a piece
that does not. The arches are beyond them, out of reach.

Where two sections meet no stone may run into the other's: a mirrored section stands beside another neighbour than the one it
was baked beside, and what was buried in the bake is black. The arcade's courses fold round the corner instead (`Panel`,
`scripts/forge/stone.py`).

## The stone

Two scans from [Poly Haven](https://polyhaven.com/license), CC0:
[Rock Face 03](https://polyhaven.com/a/rock_face_03) for the walls and [Rock Face](https://polyhaven.com/a/rock_face) for
the slabs and the metal's dents. The furniture of a level is the Crypt kit's, and of its stone.
`scripts/forge/materials.py` fetches them at 2k into `.cache/art/scans/`, each held to its hash there. The shapes, the
brass, the moss, the cloth and its emblem are original generated work.

## Rebuilding

From the repository root, with the pinned Blender that `npm run assets` fetches (`scripts/art/tools.mjs`; any Blender 4.5 LTS
runs the same script), in a few minutes on a graphics card:

```powershell
& '.tools/blender-4.5.12/blender-4.5.12-windows-x64/blender.exe' --background --factory-startup --python-exit-code 1 --python scripts/forge/build-assets.py
npm run assets
```

`-- 96` after the script's name bakes with 96 samples in place of 512, for a quick look at a change. `npm run assets` thins the
models to the `tolerance` the catalogue gives them and compresses all of it for delivery.

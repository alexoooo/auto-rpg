# The crypt's art

Two models, each built by a script, dress the crypts (`?play=dungeon`, `src/game/dungeon/`): the Rootbound
Crypt's chamber (`chamber.glb`) and the Random Crypt's kit (`kit.glb`), whose pieces `assembleCryptKit`
(`src/app/browser/environment/crypt-kit.ts`) sets out as the plan says; the Robbed Crypt and the Arena's furniture are of the kit too. Both are
built with the Arena's masonry tools ([the Forge](../../assets/forge/README.md)), and
`dressReference` (`src/app/browser/dungeon/reference-look.ts`) draws both by one set of rules: the fires are the key
light, and a faint neutral fill, the reflection and the hero's lantern keep the rest readable (`CRYPT_LIGHT`,
`src/app/browser/dungeon/lighting.ts`). The two fires nearest the camera throw shadows, by a stronger light that falls on the
stone alone: the stone is dark, and a body in that light would be white. The art carries no collision; the map's solids do.

## Rebuilding the chamber

Blender 4.5 LTS, from the repository root:

```powershell
blender --background --factory-startup --python-exit-code 1 --python scripts/dungeon/build-reference.py
```

`scripts/dungeon/build-reference.py` lays out the room and writes
`assets/art/environment/dungeon-reference/chamber.glb`: a mesh to a material, and an iron basket that the game stands
under every flame. `scripts/dungeon/masonry.py` holds what it is laid of (plinth, piers, arches, a breach, the tomb,
paving, the basket), each cut from the Arena's worn blocks (`scripts/forge/stone.py`), and `scripts/dungeon/surface.py`
gives each stone its own place on the tiled maps and, in its corners' colours, its shade, its worn edges and how
sheltered it stands, which Cycles measures.

- **Nothing stands out of its solid.** A wall is laid behind the line where the floor ends; rubble lies at the foot
  of a breach, on a niche's ledge, and in low flat pieces on the floor, which are drawn and not solid. The paving stays
  within three centimetres of the floor a body stands on.
- **A niche is .7 m deep at most.** The fog reads a face from the cell behind it, and drops what it reads from solid rock.
- **The model is built with z turned the other way**, since Blender's axes are right-handed and the game's are not.

## Rebuilding the kit

```powershell
blender --background --factory-startup --python-exit-code 1 --python scripts/dungeon/build-kit.py
```

`scripts/dungeon/build-kit.py` builds each piece of the plan (`src/game/dungeon/crypt-plan.ts`) of the same masonry, in a
cell of its own, as a mesh `<piece>__<material>` to a material.

- **A wall is whole all round**: its back and its ends show where a passage opens beside it, or where the camera's
  side is cut away. What closes an end stands a little inside its own cell, clear of the cut.
- **A joint shows dark stone, never the room behind it**: a sheet lies behind every course and under every ledge
  (`core` and `bed`, `scripts/dungeon/masonry.py`).
- **A furnishing keeps within its solid** (`CRYPT_FURNITURE`, `src/game/environment/furniture.ts`); the Arena refuses
  one that does not.
- **A fire's fitting is built about its flame**: `basket` stands on a niche's ledge, `bracket` hangs on a wall.
- **No two of a piece look alike**: as the pieces are set out, each takes its own place on the maps and its own shade,
  and the corners of the paving's squares are shifted, so that no joint runs on straight.

`scripts/dungeon/build-surfaces.py` makes the maps of the paving, the walls, the timber and the cloth, which both
Crypts wear. Their stone is grown (`grown`, `scripts/forge/quilt.py`) from `stone-source.png`: the bare faces of five slabs
of the concept picture the room was made after, each laid flat and square. Patches of them are laid side by side and cut
where they differ least, so that the map repeats and no patch shows. How light a flake is gives its height. The paving is
cracked (`cracked`), and polished by feet in patches, where a flame shows in it as glints. The walls' stone is grown
otherwise, and pitted by the heights of Poly Haven's scan `rock_face_03` (<https://polyhaven.com/a/rock_face_03>, CC0 1.0),
which the Arena's stone comes from too. The build downloads the scan and checks its SHA-256 (`SCANS` in
`scripts/forge/materials.py`). The timber comes from `wood-source.png`, an image model's;
[its prompt](../../assets/crypt-kit/wood-source.json) is recorded.

## Textures

`src/app/browser/render/textures.json` registers every downloaded map: Poly Haven CC0 sets at 1K, each row with its
source URL, SHA-256 and the materials that use it, and each source's licence listed apart by URL. `node scripts/dungeon/fetch-textures.mjs
<asset>:<consumer>:<metresPerRepeat> ...` downloads a set into `assets/art/environment/textures/` and
registers it; it checks the hashes and refuses a registry it did not write.

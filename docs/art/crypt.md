# The crypt's art

Two authored Blender sources dress the crypt (`?play=dungeon`, `src/game/dungeon/`): the Rootbound
Crypt's chamber (`chamber.glb`, drawn by `dressReference`, `src/app/browser/dungeon/reference-look.ts`) and the
Random Crypt's kit (`kit.glb`, placed by `assembleCryptKit`, `src/app/browser/environment/crypt-kit.ts`; the
Arena's columns use it too). The chamber is built with
the Arena's masonry tools and wears its stone maps ([the Forge](../../assets/forge/README.md)). The kit's
stone and timber source images come from an image model, whose prompts are recorded. The art carries no collision;
the map's solids do.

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

- **Nothing stands out of its solid.** A wall is laid behind the line where the floor ends; rubble lies in a breach
  or on a niche's ledge. The paving stays within a centimetre of the floor a body stands on.
- **A niche is .7 m deep at most.** The fog reads a face from the cell behind it, and drops what it reads from solid rock.
- **The model is built with z turned the other way**, since Blender's axes are right-handed and the game's are not.

## Rebuilding the kit

```powershell
blender --background --python scripts/dungeon/build-kit.py
```

`scripts/dungeon/build-kit.py` uses the same helpers (`crypt_geometry.py`) and writes
`assets/crypt-kit/kit.blend`, `assets/crypt-kit/manifest.json` (triangles per piece and the output
hashes) and `assets/art/environment/crypt-kit/kit.glb`: metre-space pieces with their origins
baked in. The tomb is taken from the sarcophagus in `assets/dungeon-reference/chamber.blend`. `crypt_stone.py` builds the macro
relief in the stone's faces, removes wall faces buried in their supports, and chips the paving
while keeping it within a centimetre of the collision floor.

`crypt_surfaces.py` writes nine maps beside `kit.glb`: stone albedo at 1024 px, normal at 384 px
and packed occlusion/roughness/metalness at 256 px; timber at 512/256/128 px; cloth at 128 px.
The stone and timber source PNGs (`stone-source.png`, `wood-source.png`) are generated material
inputs; [the material prompts](../../assets/crypt-kit/stone-source.json) record their provenance.
Fine normal relief is inferred from the source images' luminance; it is not a measured height
scan. Texture reduction averages each source footprint, and stone normal slopes use the UVs'
metre scale and the authored relief depth. Macro stone relief is geometry. Cloth weave is
authored at seed 161803.

## Textures

`src/app/browser/render/textures.json` registers every downloaded map: Poly Haven CC0 sets at 1K, each row with its
source URL, SHA-256 and the materials that use it, and each source's licence listed apart by URL. `node scripts/dungeon/fetch-textures.mjs
<asset>:<consumer>:<metresPerRepeat> ...` downloads a set into `assets/art/environment/textures/` and
registers it; it checks the hashes and refuses a registry it did not write.

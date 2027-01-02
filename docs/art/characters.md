# The characters' art

The game's two humans are the Character Lab's models: the man, who plays the Warrior,
and the woman, who plays the Rogue. Both use customized
MakeHuman/MPFB CC0 anatomy, skin textures, hair, eyes and rig weights; their clothing, armour,
boots, weapons, equipment fitting and preview motion are this project's work. They reach the game
through shared generated geometry and textures. The animated descriptor adds authored preview
motion; gameplay moves the same rig through physics. The [asset pipeline](assets.md) owns web
delivery. The reptile and the rat are drawn from their own sources: [the reptile](reptile.md), [the rat](rat.md).

The shared Blender fitting step (`scripts/art/boots.py`) fits each boot's toe box to the bare foot's
toe, stretching only vertices ahead of the ball. The heel, ankle, cuff and skin weights keep their
authored fit. The Warrior's welt is cut around that fitted toe. World views and the Character Lab
use the same exported geometry.

## Clothes

**A garment is a group of meshes on the body's own skeleton, and one entry of data.** Each of its meshes is named `<garment>__<part>` in the master
of every body it fits, and its entry (`garments` in `assets/characters/characters.json`, read by `src/game/appearance/garments.ts`) says:

| Field | Says |
|---|---|
| `label` | what the Lab and the Character Lab call it |
| `fits` | the art that has its meshes. The art build stops if a master has them and is not named, or is named and has none |
| `slot` | where it is worn (`SLOTS`); a body has at most one garment in each |
| `covers` | what is hidden under it: the `hair` the body has on, or the `forearm` or `feet` of its own art |
| `sounds` | `boot` or `armour`, or absent for one that makes no sound of its own |
| `tint` | what its colours are multiplied by, or absent for as they are |

**A garment in another colour is an entry with three fields**: its `label`, `cut`, the garment whose meshes it is, and its own `tint`. It fits, covers and sounds as that
one does, and adds nothing to the download. Bodies in one tint share a material (`src/app/browser/render/dyed.ts`). A tint only darkens, so a garment that
comes in many colours is cut in undyed linen or rawhide, and its entries give the colours.

What a body or a character has on is its `wears`, a list of garments. In a character's, an entry can be a list to choose from, `null` for nothing: each of
its kind takes one by its number among those it is shown with (`wornBy`), so two bandits side by side differ and a level looks the same each time it is played.
Lists of different lengths give the most outfits, and `null` for a cape or a vest changes the outline, which
tells more at the Crypt's zoom than a colour does.

**Red and polished steel are the Warrior's.** The Bandits are in moss, slate, ochre, brown and bare linen, so that he is found at a glance among them.

A dressed body always has a shirt and trousers, since the art holds no skin
under them; `base`, the head, the hands and the eyes, is always drawn. A hard piece, a buckle or a shoulder plate, is a mesh that follows one bone.

The Warrior's clothes are cut by `scripts/character-lab/realistic/warrior.py` and the Bandit's by `bandit.py` beside it; each run in Blender by itself
cuts its own again in the saved master and leaves the rest. The Bandit's are laid on the body by casting onto it (`Over`), which gives them their fit and their
skin weights. His cloth is all one material and his hide another: what tells two pieces apart, and the dirt and wear on them, are colours on their corners.

The hide's creases and the cloth's weave are photographs', Poly Haven's `fabric_leather_02` (<https://polyhaven.com/a/fabric_leather_02>) and
`hessian_230` (<https://polyhaven.com/a/hessian_230>), both CC0 1.0 and kept in `assets/character-lab/fabrics/`. `fabrics.py` takes the light and dark of both,
without the colour, and the normals of the leather, at 512 pixels, so one picture serves a garment of any colour. The Warrior's leather, linen and red wool are of the same two.

The Bandit's beard is strips of the hair's own picture, which thins out at its lower edge.

**A haircut is a garment in the `hair` slot.** With none a head is shaved, as its skin is painted with stubble. The Arena and the
Dungeon offer a character's haircuts where its clothes leave its hair bare (`garmentPicks`), and draw one by chance unless one is picked; a
Bandit takes his from his lists. Each is one of MakeHuman's, fitted to both heads by `hair.py` beside the clothes' scripts, which is run as they are once `rebuild.ps1` has downloaded
the assets, and lifted wherever the scalp showed through it. Only the ponytail is fitted in `build.py`. A new one is an entry in
`characters.json`, a line in `hair.py` and its cutout in `assets/art/catalog.json`, and costs about 200 kB, most of it its picture.

**The Robot is a character on the man's body with an art of its own**, built in code (`src/app/browser/render/robot-skin.ts`) and not in Blender.
Its designs are garments in the `design` slot, picked as a haircut is. A new one is its entry in `characters.json` and its row in `DESIGNS`.

A body makes only the meshes it wears. The delivered model joins the meshes of one garment and one material, so each is one draw; the lossless
export keeps them apart for the scripts that measure them.

### Whether a new garment needs new art

1. **Does the look need it?** Cut it in the fabrics there are and look at it in the Crypt. Add a picture only for a fault that can be named there.
2. **Can it be seen?** At its closest zoom the Crypt shows about 540 pixels to the metre on a screen 2,000 pixels tall, and about 190 at the zoom it opens at.
3. **What does it add to one screen's download?** The limit in the art build is of everything on the server, which no player downloads whole.

| Piece | Costs |
|---|---|
| Another garment in a new colour | nothing |
| A thousand corners | about 20 kB |
| A fabric's light and dark, 512 pixels | about 65 kB |
| A fabric's normals, 512 pixels | 240 to 320 kB, so only where the light and dark alone look flat |

The Bandit's garments, beard and both fabrics are 1.2 MB of the man's 4.8. All of a body's garments are in its one file, worn or not. That is the simplest while those
nobody on a screen wears are under 2 MB; past that, give each garment a file.

## Where each file comes from

| File | Made by | Read by |
|---|---|---|
| `assets/character-lab/man.blend`, `woman.blend` | the authoring generator and refresh scripts | `npm run assets`, the measurement export below |
| `assets/art/textures/` | the authoring scripts, original bytes named by SHA-256 | both masters and the web encoder |
| `public/assets/generated/` | `npm run assets` | the Character Lab's and gameplay skins through the generated manifest |
| lossless cached GLBs | `npm run assets` | inspection and measurement scripts, `node scripts/fingerprint.mjs --character` |
| `assets/humanoid/skin-bounds.json` | exact skin tops transcribed from the lossless source accessors | `src/core/bodies/human/model.ts` |
| `assets/humanoid/man.bin`, `woman.bin` | `scripts/humanoid/export-rig.py` | the core's rig (`src/core/bodies/human/rig.ts`), the skins |
| `assets/humanoid/*-trunk-hull.bin` | `node scripts/humanoid/clothed-envelope.mjs --write`, from the lossless cached GLBs (`losslessModelPath`, `scripts/art/paths.mjs`) | the core's envelope (`src/core/bodies/human/envelope.ts`) |
| `assets/humanoid/*-hands.bin` | `node scripts/humanoid/hand-envelope.mjs --write` | the core's hands (`src/core/bodies/human/hands.ts`) |

The rig, skin bounds, trunk hulls and hands are `SOURCES` entries (`src/core/sources.ts`).
The core reads this exact metadata; compressed web assets never supply anatomical measurements.

## Building the human models

The generator is `scripts/character-lab/realistic/build.py`, run in Blender through its wrapper
(`-Blender` defaults to `blender` on the path):

```powershell
scripts/character-lab/realistic/rebuild.ps1 -Blender PATH_TO_BLENDER_EXE
```

The wrapper downloads MPFB and MakeHuman's core assets to the ignored `.tools/mpfb`; it installs
nothing into the user's Blender preferences. MPFB is pinned to commit
`3edf9df0551765be43563d047888cf7877eb89b4`; its code is GPLv3, and its graphical assets and
generated output are CC0 (see [its licence](https://github.com/makehumancommunity/mpfb2/blob/3edf9df0551765be43563d047888cf7877eb89b4/LICENSE.md)
and `assets/character-lab/MAKEHUMAN-CC0.txt`). The asset archive is
[MakeHuman's system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html),
downloaded by the wrapper (`makehuman_system_assets_cc0.zip`, saved as `.tools/mpfb/assets.zip`) and checked against SHA256 `B542127A8E25547C7C29C19F2D1D2ADB9A664C80396ECD694095DBC8028A0107`. The
models use the middle-aged Caucasian male and young Caucasian female skins, low-poly eyes,
eyebrow001, eyelashes01, teeth_base, and the short01 to short04 and ponytail01 hair, all from that CC0 pack.
Original maps are shared outside the masters under `assets/art/textures/`; generated web maps
are self-hosted. Nothing depends on `.tools` at runtime.

The build's helpers, beside it:

- `motion.py`: equipment placed relative to the anatomy, fitted finger poses, and the
  walk-and-attack timeline. Equipped poses refuse unreachable wrist targets while authoring.
- `rig.py`: shoulder and forearm twist spread across helper joints, skin influences normalized.
  The skin passes from the forearm to the hand within about 2 cm either side of the wrist (`FOREARM_KNOTS`), so that it bends there.
  Shoulder plates follow the upper arm's swing without its full axial twist.
- `grip_fit.py`: finger flexion fitted against a handle using the weighted skin itself.
- `phases.py`: one timeline for the bow's poses, string flex, fingers and the arrow's release;
  `morph_export.py` binds the flex and string to the exported clips. The arrow has its own joint,
  so it leaves the hand in world space.
- `refresh_motion.py` and `refresh_deformation.py`: re-author the motion, or rebake the
  deformation helpers, on a saved body without rebuilding MPFB.
- `warrior.py` cuts the Warrior's clothes and plate in the rest frame, after the rig has its twist
  helpers. The breast and waist follow the spine, each shoulder cap blends from clavicle to arm,
  and each half of the split coat and its suspended plates follows its thigh. The script groups
  parts by material and clothing switch. It generates the steel's roughness and metallic map
  under `assets/art/textures/`. To refit just this outfit on the saved master, run
  `blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/character-lab/realistic/warrior.py`,
  then `npm run assets`. The decorative layers are outside the measured body envelope.

## Exporting the game's derivatives

`npm run assets` builds the shared runtime descriptors and lossless inspection exports without
saving over the sources or changing physics metadata. An explicit anatomy update uses
`scripts/humanoid/export-rig.py`, which writes a lossless measurement GLB under
`.tmp/art-measurements/` and updates the rig JSON:

```powershell
blender --background --disable-autoexec assets/character-lab/man.blend --python scripts/humanoid/export-rig.py
blender --background --disable-autoexec assets/character-lab/woman.blend --python scripts/humanoid/export-rig.py -- woman
```

The GLB keeps the source's mesh, UVs, materials, embedded textures and rest transforms, and drops
the preview animation, authoring helpers and (for the man) the bow. The JSON holds the source's
SHA-256, the anatomy's lengths, bone frames, the palm, grip frames, equipment geometry and the
authored finger poses.

## Checking the models

The checks (`scripts/character-lab/validation.mjs`) read the real GLBs: that the palm and finger
pads lie on the sword's, shield's and bow's grips (`gripDistances`, `contactPatch` and `gripGap`),
that the wrists keep their area (`wristAreaRatio`) and the forearms their girth
(`forearmExpansion`), and that the arms and what they carry clear the head, the body and each
other (`surfaceIndex`, `meshCrossesSurface`, `skinPart`). They are sampled surface checks, not
proof of clearance between samples; a person looks as well.

`node scripts/fingerprint.mjs --character` prints a hash of what these checks measure on both
models, at three frames of every clip: a change to the checks that is meant to change nothing
leaves it as it was.

With a server on the script's port, and Playwright fetched for the run (it is not a dependency);
every script launches Microsoft Edge (`channel: 'msedge'`). Without a URL, a script opens
`http://127.0.0.1:5183/character-lab/` (`browser-check.mjs`, `visual-review.mjs`,
`realistic-grips.mjs`) or port 5182 (`anatomy-review.mjs`, `grip-review.mjs`): after
`npm run build`, serve that port with
`npm run preview -- --port <port> --strictPort --host 127.0.0.1`, and stop the preview by its PID
after.

- `npm exec --yes --package=playwright -- node scripts/character-lab/browser-check.mjs URL`: every
  loadout and animation sample, retained loadouts, orbit and zoom, grip framing, browser errors and
  resource counts; captures go to `.tmp/character-lab/`.
- `visual-review.mjs URL fighter` (or `rogue`, with `armour` to add it): grip close-ups and front,
  side, rear and overhead attack poses. Look at the frames between poses too.
- `anatomy-review.mjs` and `grip-review.mjs` (URL argument, default port 5182) and
  `realistic-grips.mjs` (fixed to port 5183): further captures.
  `geometry-report.mjs` and `contact-report.mjs` print measurements from the GLBs in Node.

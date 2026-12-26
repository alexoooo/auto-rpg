"""
Blender 4.5 LTS: --background --factory-startup --python-exit-code 1 --python scripts/dungeon/build-surfaces.py

The Crypt kit's paving, timber and cloth, as maps that repeat, beside `kit.glb`: the timber's from `wood-source.png`, whose fine
relief is read from how light it is, the paving's and the walls' stone from scans (Poly Haven, CC0), and the cloth's weave from a seed.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/forge'))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from deliver import save  # noqa: E402
from maps import smooth, tiled  # noqa: E402
from materials import scan  # noqa: E402
from stone import ramp  # noqa: E402

OUT = ROOT / 'assets/art/environment/crypt-kit'


def reduced(a, size):
    """A map of `size` texels a side, each the mean of what it covers."""
    for axis in (0, 1):
        values = np.moveaxis(a, axis, 0)
        edges = np.arange(size + 1) * values.shape[0] / size
        whole = np.minimum(edges.astype(int), values.shape[0] - 1)
        part = (edges - whole).reshape((-1,) + (1,) * (values.ndim - 1))
        summed = np.concatenate([np.zeros_like(values[:1]), np.cumsum(values, axis=0, dtype=np.float64)])
        a = np.moveaxis(np.diff(summed[whole] + values[whole] * part, axis=0) * size / values.shape[0], 0, axis)
    return a


def relief(height, steep):
    """The normal map of a surface that repeats."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * steep
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * steep
    n = np.stack([-dx, -dy, np.ones_like(dx)], axis=-1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5


def scanned(name, channel, side):
    """A map of Poly Haven's `name` (`SCANS` in `scripts/forge/materials.py`), as it is seen, `side` texels a side."""
    image = scan(name, channel)
    wide = image.size[0]
    pixels = np.empty(wide * wide * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    return reduced(pixels.reshape(wide, wide, 4)[:, :, :3], side)


def paving(side=1024):
    """
    Worn flagstone two metres across, from a scan of worn rock: greyed, stained, and laid on broad low waves, so that a flame is
    seen in its damp places as many small glints and not as one.
    """
    def cloud(cells, seed):
        return sum(tiled(cells * 2 ** k, seed + k, side) / 2 ** k for k in range(4)) / 1.875
    rock = scanned('worn_rock_natural_01', 'diff', side)
    light = rock @ np.array([.2126, .7152, .0722])
    grain = light - smooth(light, 70)
    grain = np.clip(grain / grain.std(), -3, 3)
    stain, wet = cloud(3, 101) - .5, cloud(7, 131) - .5
    # What a camera ten metres off still tells apart: the scan's flakes and scratches of a centimetre and more.
    flaked = smooth(light, 2) - smooth(light, 14)
    flaked = np.clip(flaked / flaked.std(), -2.5, 2.5)
    crisp = light - smooth(light, 5)
    crisp = np.clip(crisp / crisp.std(), -3, 3)
    tone = .47 + .045 * grain + .085 * flaked + .03 * crisp + .05 * stain + .05 * (cloud(12, 105) - .5)
    pits = ramp(tiled(150, 151, side) * (.5 + .8 * cloud(5, 152)), .8, .95)
    tone = tone * (1 - .4 * pits)
    warm = .05 * (cloud(4, 111) - .5) + .012 * grain
    save(OUT, 'paving-albedo', np.clip(tone, .04, 1)[:, :, None] * np.stack([1 + warm, np.ones_like(warm), 1 - warm], axis=-1), True)
    face = scanned('worn_rock_natural_01', 'nor_gl', side) * 2 - 1
    slope = face[:, :, :2] / np.maximum(face[:, :, 2:], .2)
    for cells, seed, steep in [(11, 141, .035), (26, 142, .035)]:
        wave = relief(tiled(cells, seed, side), 1) * 2 - 1
        wave = wave[:, :, :2] / wave[:, :, 2:]
        slope = slope + wave * steep / wave.std()
    normal = np.concatenate([slope, np.ones((side, side, 1))], axis=-1)
    save(OUT, 'paving-normal', normal / np.linalg.norm(normal, axis=-1, keepdims=True) * .5 + .5, False)
    rough = .6 - np.clip(wet * 2.2, -.12, .3) - .02 * grain
    save(OUT, 'paving-orm', reduced(np.stack([np.ones_like(rough), np.clip(rough, .3, 1), np.zeros_like(rough)], axis=-1), 512), False)


def masonry(side=1024):
    """The cut stone of the walls, from a scan of weathered rock: greyed, and evened from one side of the map to the other."""
    rock = scanned('rock_08', 'diff', side)
    light = rock @ np.array([.2126, .7152, .0722])
    even = light - .7 * (smooth(light, 90) - light.mean())
    tone = .5 + (even - even.mean()) * .11 / even.std()
    hue = rock / light[:, :, None]
    save(OUT, 'masonry-albedo', np.clip(tone, .05, 1)[:, :, None] * (1 + .35 * (hue - 1)), True)
    save(OUT, 'masonry-normal', scanned('rock_08', 'nor_gl', side), False)
    rough = np.clip(.78 - .5 * (even - even.mean()), .5, 1)
    save(OUT, 'masonry-orm', reduced(np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], axis=-1), 512), False)


def timber():
    image = bpy.data.images.load(str(OUT / 'wood-source.png'))
    width, height = image.size
    wood = np.array(image.pixels[:], dtype=np.float32).reshape(height, width, 4)[:, :, :3]
    save(OUT, 'wood-albedo', reduced(wood, 512), True)
    grain = reduced(wood, 256) @ np.array([.2126, .7152, .0722])
    save(OUT, 'wood-normal', relief(grain, 4), False)
    save(OUT, 'wood-orm', reduced(np.stack([.85 + grain * .15, .72 + grain * .25, np.zeros_like(grain)], axis=-1), 128), False)


def cloth():
    y, x = np.mgrid[:128, :128] / 128
    weave = np.sin(x * np.pi * 64) * np.sin(y * np.pi * 64)
    grain = np.random.default_rng(161803).random((128, 128))
    save(OUT, 'cloth-albedo', np.repeat((.66 + .06 * weave + .06 * grain)[:, :, None], 3, axis=2), True)
    save(OUT, 'cloth-normal', relief(weave * .04, 1), False)
    save(OUT, 'cloth-orm', np.stack([np.ones_like(x), .88 + .1 * grain, np.zeros_like(x)], axis=-1), False)


paving()
masonry()
timber()
cloth()

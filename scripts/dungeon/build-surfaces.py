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


def cracked(side, count):
    """Cracks that run in straight lengths over a map that repeats, 1 in the middle of the widest and 0 in whole stone: each forks and closes toward its end."""
    rng = np.random.default_rng(577)
    deep = np.zeros((side, side))
    runs = [(*rng.random(2) * side, rng.random() * 2 * np.pi, rng.uniform(.25, .6) * side, 1.0) for _ in range(count)]
    while runs:
        x, y, way, length, wide = runs.pop()
        bend = 0
        for step in range(int(length)):
            bend = np.clip(.8 * bend + rng.normal(0, .08), -.3, .3)
            if rng.random() < .04:
                way += rng.normal(0, .3)
            x, y = x + np.cos(way + bend), y + np.sin(way + bend)
            left = wide * (1 - step / length) ** .6
            row, column = int(y) % side, int(x) % side
            deep[row, column] = max(deep[row, column], left)
            if left > .55:
                deep[row, (column + 1) % side] = max(deep[row, (column + 1) % side], left)
            if rng.random() < .006 and wide > .4:
                runs.append((x, y, way + rng.choice([-1, 1]) * rng.uniform(.5, 1.1), (length - step) * .6, left * .7))
    return deep


def paving(side=1024):
    """
    Worn flagstone: its flakes, their colour and their relief from a scan of worn rock, greyed and evened from one side of the map to
    the other, cracked and stained, and polished by feet in patches, so that a flame is seen in it as a few tight glints.
    """
    def cloud(cells, seed):
        return sum(tiled(cells * 2 ** k, seed + k, side) / 2 ** k for k in range(4)) / 1.875
    rock = scanned('worn_rock_natural_01', 'diff', side)
    light = rock @ np.array([.2126, .7152, .0722])
    flakes = light / smooth(light, 150)
    flakes = (flakes - flakes.mean()) / flakes.std()
    # Feet have worn it level: only its deepest pits and its sharpest edges are left.
    flakes = np.sign(flakes) * np.clip(np.abs(flakes) - .4, 0, 2.2)
    # Another's stains, a hand to a pace across, with edges of their own.
    stains = scanned('rock_08', 'diff', side) @ np.array([.2126, .7152, .0722])
    stains = np.clip((stains / smooth(stains, 150) - 1) / .22, -1.8, 1.8)
    cracks = smooth(cracked(side, 6), 1)
    polished = ramp(cloud(14, 131), .46, .68)
    tone = (.47 + .08 * flakes + .05 * stains + .14 * (cloud(3, 101) - .5) + .06 * (cloud(14, 105) - .5)) * (1 - .8 * cracks)
    warm = .05 * (cloud(4, 111) - .5) + .012 * flakes
    save(OUT, 'paving-albedo', np.clip(tone, .04, 1)[:, :, None] * np.stack([1 + warm, np.ones_like(warm), 1 - warm], axis=-1), True)
    face = scanned('worn_rock_natural_01', 'nor_gl', side) * 2 - 1
    crack = relief(-cracks, 1.6) * 2 - 1
    # What is polished shows its flakes the more, in the light it throws back.
    slope = (.55 + .45 * polished[:, :, None]) * face[:, :, :2] / np.maximum(face[:, :, 2:], .2) + crack[:, :, :2] / crack[:, :, 2:]
    normal = np.concatenate([slope, np.ones((side, side, 1))], axis=-1)
    save(OUT, 'paving-normal', normal / np.linalg.norm(normal, axis=-1, keepdims=True) * .5 + .5, False)
    rough = .88 - .38 * polished + .15 * cracks
    save(OUT, 'paving-orm', reduced(np.stack([np.ones_like(rough), np.clip(rough, .3, 1), np.zeros_like(rough)], axis=-1), 512), False)


def masonry(side=1024):
    """
    The cut stone of the walls: a scan of rock, its colour greyed and evened from one side of the map to the other, its breaks and
    pits from its own heights, cracked here and there.
    """
    rock = scanned('rock_face_03', 'diff', side)
    light = rock @ np.array([.2126, .7152, .0722])
    even = light - .7 * (smooth(light, 90) - light.mean())
    high = scanned('rock_face_03', 'disp', side)[:, :, 0]
    high = high - smooth(high, 60)
    high, cracks = np.clip(high / high.std(), -3, 3), smooth(np.roll(cracked(side, 2), side // 3, axis=0), 1)
    # Its faces are cut flat: what is left of its shape is pits and breaks a finger across.
    pits = np.clip(high - smooth(high, 9), -1.6, .35)
    # A hollow holds dirt.
    tone = .5 + (even - even.mean()) * .045 / even.std() + .03 * np.clip(high, -2, 1) + .09 * pits
    tone = tone * (1 - .6 * cracks)
    hue = rock / light[:, :, None]
    save(OUT, 'masonry-albedo', np.clip(tone, .05, 1)[:, :, None] * (1 + .35 * (hue - 1)), True)
    save(OUT, 'masonry-normal', relief(pits + .12 * smooth(high, 5) - 2.5 * cracks, .7), False)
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

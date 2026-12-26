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


def flaking(side):
    """
    Stone that has come away in flakes, as heights from 0 to 1: level shelves with ragged edges, a few centimetres to a decimetre
    across, each a thin step over the next.
    """
    def cloud(cells, seed, times=4):
        return sum(tiled(cells * 2 ** k, seed + k, side) / 1.7 ** k for k in range(times)) / sum(1.7 ** -k for k in range(times))
    row, column = np.mgrid[:side, :side]
    bent = [((cloud(9, seed) - .5) * side * .09).astype(int) for seed in (161, 171)]
    high = cloud(8, 181, 5)[(row + bent[0]) % side, (column + bent[1]) % side]
    high = (high - high.min()) / np.ptp(high) * 4
    # A step is sharp here and worn away there.
    worn = .2 + .8 * ramp(cloud(6, 191), .36, .52)
    return (np.floor(high) + ramp(high % 1, 0, worn)) / 4


def cracked(side, count):
    """Cracks that wander over a map that repeats, 1 in the middle of the widest and 0 in whole stone: each forks and closes toward its end."""
    rng = np.random.default_rng(577)
    deep = np.zeros((side, side))
    runs = [(*rng.random(2) * side, rng.random() * 2 * np.pi, rng.uniform(.25, .6) * side, 1.0) for _ in range(count)]
    while runs:
        x, y, way, length, wide = runs.pop()
        bend = 0
        for step in range(int(length)):
            bend = np.clip(.9 * bend + rng.normal(0, .06), -.4, .4)
            if rng.random() < .03:
                way += rng.normal(0, .45)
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
    Worn flagstone: its colour, its scratches and its cracks from a scan of worn rock, greyed and stained, its relief that of
    `flaking` stone, level but for the flakes' edges, so that a flame is seen in it as a few tight glints where feet have polished it.
    """
    def cloud(cells, seed):
        return sum(tiled(cells * 2 ** k, seed + k, side) / 2 ** k for k in range(4)) / 1.875
    rock = scanned('worn_rock_natural_01', 'diff', side)
    light = rock @ np.array([.2126, .7152, .0722])
    crisp = smooth(light, 1) - smooth(light, 24)
    crisp = np.clip(crisp / crisp.std(), -3, 2)
    flakes, cracks = flaking(side), smooth(cracked(side, 10), 1)
    # What feet have polished shines, in patches a hand to a pace across.
    polished = ramp(cloud(14, 131), .46, .68)
    tone = .47 + .05 * crisp + .13 * (smooth(flakes, 2) - .5) + .03 * np.clip((light - smooth(light, 3)) / light.std() * 4, -2, 2) + .3 * (cloud(3, 101) - .5) + .2 * (cloud(14, 105) - .5)
    tone = tone * (1 - .75 * cracks) * (1 - .12 * ramp(smooth(cracks, 40), .01, .06))
    warm = .05 * (cloud(4, 111) - .5) + .01 * crisp
    save(OUT, 'paving-albedo', np.clip(tone, .04, 1)[:, :, None] * np.stack([1 + warm, np.ones_like(warm), 1 - warm], axis=-1), True)
    face = scanned('worn_rock_natural_01', 'nor_gl', side) * 2 - 1
    slope = .5 * face[:, :, :2] / np.maximum(face[:, :, 2:], .2)
    for height, steep in [(smooth(flakes, 3), 3.5), (-cracks, 1.2), (smooth(cloud(10, 141), 16), 1.4)]:
        step = relief(height, steep) * 2 - 1
        slope = slope + step[:, :, :2] / step[:, :, 2:]
    normal = np.concatenate([slope, np.ones((side, side, 1))], axis=-1)
    save(OUT, 'paving-normal', normal / np.linalg.norm(normal, axis=-1, keepdims=True) * .5 + .5, False)
    rough = .88 - .44 * polished + .15 * cracks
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

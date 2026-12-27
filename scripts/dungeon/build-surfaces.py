"""
Blender 4.5 LTS: --background --factory-startup --python-exit-code 1 --python scripts/dungeon/build-surfaces.py

The Crypt kit's paving, timber and cloth, as maps that repeat, beside `kit.glb`: the timber's from `wood-source.png`, whose fine
relief is read from how light it is, the paving's and the walls' stone from the concept's own (`stone-source.png`), and the cloth's
weave from a seed.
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
from quilt import grown  # noqa: E402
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


def evened(a, wide):
    """A picture with its slow changes over `wide` texels, which are its light's, taken away."""
    reach = np.exp(-.5 * (np.arange(-3 * wide, 3 * wide + 1) / wide) ** 2)
    slow = np.pad(a, 3 * wide, mode='symmetric')
    for axis in (0, 1):
        slow = np.apply_along_axis(np.convolve, axis, slow, reach / reach.sum(), 'valid')
    return a - slow


def enlarged(a, side):
    """A map that repeats, drawn at `side` texels a side."""
    t = (np.arange(side) + .5) * len(a) / side - .5
    i, f = np.floor(t).astype(int), t % 1
    # Catmull and Rom's curve through four texels keeps a flake's edge.
    weights = np.stack([-f + 2 * f ** 2 - f ** 3, 2 - 5 * f ** 2 + 3 * f ** 3, f + 4 * f ** 2 - 3 * f ** 3, f ** 3 - f ** 2]) / 2
    for axis in (0, 1):
        a = np.moveaxis(sum(w[:, None, None] * np.moveaxis(a, axis, 0)[(i + k - 1) % a.shape[axis]]
                            for k, w in enumerate(weights)), 0, axis)
    return a


def stone(seed, side):
    """
    Worn stone, grown from the bare faces of the concept's slabs (`stone-source.png`), as a map that repeats: how light it is, about
    none and in shares of its spread, and how much redder and bluer than grey.
    """
    image = bpy.data.images.load(str(OUT / 'stone-source.png'))
    wide, high = image.size
    faces = np.array(image.pixels[:], dtype=np.float64).reshape(high, wide, 4)[:, :, :3]
    pictures = []
    for left in range(0, wide, high):
        face = faces[:, left:left + high]
        light = face @ np.array([.2126, .7152, .0722])
        tone = evened(np.log(light + .01), 38)
        hue = [evened(np.log(face[:, :, k] / light), 38) for k in (0, 2)]
        pictures.append(np.stack([tone / tone.std(), *hue], axis=-1))
    whole = enlarged(grown(np.array(pictures), 12, 56, 14, seed), side)
    tone = whole[:, :, 0]
    # A flake's edge is drawn sharper than so small a picture has it.
    return np.clip(tone + 1.2 * (tone - smooth(tone, 6)), -3.5, 3.5), whole[:, :, 1:]


def coloured(tone, hue):
    return np.clip(tone, .04, 1)[:, :, None] * np.exp(np.stack([hue[:, :, 0], np.zeros_like(tone), hue[:, :, 1]], axis=-1))


def cloud(cells, seed, side):
    return sum(tiled(cells * 2 ** k, seed + k, side) / 2 ** k for k in range(4)) / 1.875


def paving(side=1024):
    """
    Worn flagstone, its flakes standing by how light they are, cracked and stained, and polished by feet in patches, so that a flame is
    seen in it as a few tight glints.
    """
    flakes, hue = stone(7, side)
    cracks = smooth(cracked(side, 6), 1)
    polished = ramp(cloud(14, 131, side), .46, .68)
    tone = .5 * np.exp(.1 * flakes) * (1 + .5 * (cloud(4, 101, side) - .5)) * (1 - .8 * cracks)
    save(OUT, 'paving-albedo', coloured(tone, .5 * hue), True)
    # What is polished shows its flakes the more, in the light it throws back.
    slope = (relief(flakes, .5) * 2 - 1) + (relief(-cracks, 1.6) * 2 - 1)
    save(OUT, 'paving-normal', slope / np.linalg.norm(slope, axis=-1, keepdims=True) * .5 + .5, False)
    rough = .86 - .36 * polished - .07 * flakes + .15 * cracks
    save(OUT, 'paving-orm', reduced(np.stack([np.ones_like(rough), np.clip(rough, .3, 1), np.zeros_like(rough)], axis=-1), 512), False)


def masonry(side=1024):
    """The cut stone of the walls: the paving's, grown otherwise, with the pits and breaks of a scan of rock."""
    flakes, hue = stone(11, side)
    high = scanned('rock_face_03', 'disp', side)[:, :, 0]
    high = high - smooth(high, 60)
    high = np.clip(high / high.std(), -3, 3)
    # Its faces are cut flat: what is left of the rock's shape is pits and breaks a finger across.
    pits = np.clip(high - smooth(high, 9), -1.6, 0)
    # A hollow holds dirt.
    tone = .53 * np.exp(.07 * flakes + .14 * pits) * (1 + .3 * (cloud(5, 211, side) - .5))
    save(OUT, 'masonry-albedo', coloured(tone, .5 * hue), True)
    save(OUT, 'masonry-normal', relief(.6 * smooth(flakes, 1) + .8 * pits, .7), False)
    rough = np.clip(.8 - .04 * flakes, .5, 1)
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

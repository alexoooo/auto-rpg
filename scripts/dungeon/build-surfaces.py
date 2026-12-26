"""
Blender 4.5 LTS: --background --factory-startup --python-exit-code 1 --python scripts/dungeon/build-surfaces.py

The Crypt kit's paving, timber and cloth, as maps that repeat, beside `kit.glb`: the timber's from `wood-source.png`, whose fine
relief is read from how light it is, and the paving's cleft stone and the cloth's weave from a seed. The stone of its walls is the
Arena's (`scripts/forge/build-assets.py`).
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/forge'))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from deliver import save  # noqa: E402
from maps import smooth, tiled  # noqa: E402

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


def flakes(cells, seed, side, warp):
    """
    Stone split into plates, `cells` to a side of a map that repeats, their edges bent by `warp` (x, y) texels: how high each plate
    lies, 0 to 1, and how far each texel is from the nearest edge, as a share of a plate.
    """
    rng = np.random.default_rng(seed)
    sites, high = rng.random((cells, cells, 2)), rng.random((cells, cells))
    y, x = np.mgrid[:side, :side]
    x, y = ((v + w) * cells / side for v, w in zip((x, y), warp))
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    near, second, level = np.full((side, side), 9.0), np.full((side, side), 9.0), np.zeros((side, side))
    for dj in range(-2, 3):
        for di in range(-2, 3):
            place = sites[(j + dj) % cells, (i + di) % cells]
            far = np.hypot(i + di + place[..., 0] - x, j + dj + place[..., 1] - y)
            closer = far < near
            second = np.where(closer, near, np.minimum(second, far))
            level = np.where(closer, high[(j + dj) % cells, (i + di) % cells], level)
            near = np.where(closer, far, near)
    return level, (second - near) / 2


def paving(side=1024):
    """
    Worn paving stone two metres across, split along its bed: faces that feet have smoothed, broken by low steps where a flake has
    gone, by pits and by hair cracks. A step is lit along its upper edge and dirty at its foot.
    """
    def cloud(cells, seed):
        return sum(tiled(cells * 2 ** k, seed + k, side) / 2 ** k for k in range(4)) / 1.875

    def bent(cells, seed, by):
        return (cloud(cells, seed) - .5) * by, (cloud(cells, seed + 50) - .5) * by
    height, worn = np.zeros((side, side)), cloud(4, 3)
    # Large flakes are few and low; small ones gather where the face is less worn.
    for cells, seed, high, share in [(7, 11, 1, .75), (17, 12, .5, .55), (41, 13, .26, .4)]:
        level, _ = flakes(cells, seed, side, bent(cells * 2, seed + 20, side / cells * 1.7))
        gone = np.clip((cloud(cells, seed + 30) - (1 - share) * .78) * 9, 0, 1)
        height -= high * gone * level * (.35 + .65 * np.clip((worn - .35) * 4, 0, 1))
    _, rift = flakes(3, 71, side, bent(9, 72, 90))
    crack = np.clip(1 - rift * 210, 0, 1) * np.clip((cloud(5, 75) - .46) * 9, 0, 1)
    pits = np.clip((tiled(170, 81, side) * tiled(90, 82, side) - .56) * 6, 0, 1)
    height = smooth(height, 2) - .9 * smooth(crack, 1) - .3 * smooth(pits, 1)
    height += .5 * (cloud(5, 91) - .5) + .05 * (tiled(256, 92, side) - .5)
    # Above what lies about it, an edge is rubbed pale; below it, dirt has settled.
    edge = height - smooth(height, 14)
    hollow = height - smooth(height, 90)
    tone = .47 + .2 * (cloud(3, 101) - .5) + .34 * (cloud(11, 105) - .5) + .12 * (tiled(256, 107, side) - .5)
    tone = tone + 1.2 * np.clip(edge, -.3, .25) + .5 * np.clip(hollow, -.5, .3) - .3 * smooth(crack, 2)
    warm = .07 * (cloud(4, 111) - .5) + .05 * np.clip(-hollow, 0, .5)
    save(OUT, 'paving-albedo', np.clip(tone, .04, 1)[:, :, None] * np.stack([1 + warm, np.ones_like(warm), 1 - warm], axis=-1), True)
    save(OUT, 'paving-normal', relief(height, 2.4), False)
    rough = .68 + .2 * (cloud(6, 121) - .5) - .35 * np.clip(hollow, -.5, .3)
    save(OUT, 'paving-orm', reduced(np.stack([np.ones_like(rough), np.clip(rough, .4, 1), np.zeros_like(rough)], axis=-1), 512), False)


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
timber()
cloth()

"""Maps that repeat, as arrays with a texel to an entry."""
import numpy as np


def halved(a):
    """A map of half as many texels a side."""
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4


def smooth(a, times):
    """A map that repeats, each texel evened with its neighbours, `times` over."""
    for _ in range(times):
        a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a


def tiled(cells, seed, side=1024):
    """Value noise that repeats over the map, `cells` to a side of its `side` texels."""
    t = np.arange(side) * cells / side
    i, f = np.floor(t).astype(int), t % 1
    f = f * f * (3 - 2 * f)
    grid = np.random.default_rng(seed).random((cells, cells))
    a, b = grid[i][:, i], grid[i][:, (i + 1) % cells]
    c, d = grid[(i + 1) % cells][:, i], grid[(i + 1) % cells][:, (i + 1) % cells]
    x, y = f[None, :], f[:, None]
    return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y

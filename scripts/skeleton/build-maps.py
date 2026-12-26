"""
Blender 4.5 LTS: --background --factory-startup --python-exit-code 1 --python scripts/skeleton/build-maps.py

Old bone as two maps that repeat, the same each time from the same seeds: `bone-color.png`, what its stains, pores and cracks take
from the bone's own colour, and `bone-normal.png`, how deep they lie.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/forge'))
import numpy as np  # noqa: E402
from deliver import save  # noqa: E402
from maps import halved, smooth, tiled  # noqa: E402

OUT = ROOT / 'assets/art/environment/skeleton'
SIDE = 1024


def cracks(count, long, seed):
    """Hairline cracks from 0 to 1 deep, each a line that wanders and now and then forks."""
    rng = np.random.default_rng(seed)
    out = np.zeros((SIDE, SIDE))
    starts = [(rng.uniform(0, SIDE, 2), rng.uniform(0, 2 * np.pi), rng.uniform(*long), 1.0) for _ in range(count)]
    while starts:
        at, way, left, deep = starts.pop()
        whole, heading = left, way
        while left > 0:
            y, x = int(at[0]) % SIDE, int(at[1]) % SIDE
            out[y, x] = max(out[y, x], deep * min(1, 2.2 * left / whole))
            # It keeps its way and breaks at an angle, as what is brittle does.
            if rng.random() < .09:
                way = heading + rng.normal(0, .55)
            at = at + np.array([np.sin(way), np.cos(way)]) * .8
            left -= .8
            if deep > .5 and rng.random() < .006:
                starts.append((at, way + rng.choice((-1, 1)) * rng.uniform(.5, 1.1), left * rng.uniform(.3, .7), deep * .7))
    return out


def main():
    stain = tiled(5, 1) * .45 + tiled(13, 2) * .33 + tiled(31, 3) * .22
    stain = np.clip((stain - .34) * 2.4, 0, 1)
    pores = np.random.default_rng(4).random((SIDE, SIDE)) < .012 * np.clip((tiled(9, 5) - .35) * 3, 0, 1)
    pores = np.clip(smooth(pores.astype(float), 3) * 6, 0, 1)
    line = np.maximum(cracks(20, (120, 420), 6), .6 * cracks(110, (14, 80), 7))
    wide = np.clip(line + .8 * (np.roll(line, 1, 0) + np.roll(line, 1, 1)), 0, 1)
    grain = tiled(380, 8) * .6 + tiled(120, 9) * .4
    rubbed = np.clip((tiled(8, 10) * .6 + tiled(21, 11) * .4 - .52) * 4, 0, 1)
    light = (.62 + .16 * grain + .2 * rubbed) * (1 - .38 * stain) * (1 - .55 * pores) * (1 - .8 * wide) * (1 - .25 * smooth(wide, 6))
    # Stains are brown: they take more of the blue than of the red.
    brown = np.stack([1 + 0 * stain, 1 - .07 * stain - .08 * wide, 1 - .2 * stain - .16 * wide], axis=2)
    save(OUT, 'bone-color', halved(np.sqrt(np.clip(light, 0, 1))[:, :, None] * brown), True)
    dy, dx = np.gradient(-2.2 * smooth(wide, 1) - 1.1 * pores + .8 * tiled(57, 12) + .5 * grain)
    normal = halved(np.stack([-dx, -dy, np.ones_like(dx) * .9], axis=2))
    save(OUT, 'bone-normal', normal / np.linalg.norm(normal, axis=2, keepdims=True) * .5 + .5, False)


main()

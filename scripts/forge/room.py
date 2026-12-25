"""
The Forge's room, made for an eighth of the ring: the sections behind the fires at 0 and 45 degrees and the two between them.
The mirror image of those two and quarter turns of all four fill the rest (`src/app/browser/arena/forge-room.ts`).

What stands in the ring keeps inside the solids that stop a body there (`src/game/arena/solids.ts`): the parapet, a box
to each 15 degrees from 13 to 13.5 m out and 1.25 m high, and a post to each fire, 12.3 m out, eight-sided, 1.1 m across.
"""
import math
import random
import numpy as np
from stone import Panel, Piece, block, course, lathe, lengths, noise, ramp, wedge

STEP = 15
WALL = {'inner': 13.0, 'outer': 13.5, 'height': 1.25}
POST = {'ring': 12.3, 'radius': .55, 'height': 1.7}
# The arcade: its pillars' faces, the wall over its arches and the back of its niches, m from the centre; its heights, m.
ARCADE = {'pillar': 13.66, 'face': 13.98, 'back': 14.62, 'foot': 1.12, 'spring': 3.32, 'top': 7.4, 'arch': 1.22, 'ring': .36}
GRATE = {'half': .43, 'low': .2, 'high': .94}


def half_width(radius):
    return radius * math.tan(math.radians(STEP / 2))


def flat_of(low, high, scale=1.0):
    """A rectangle's four corners unfolded, from the lower left round; `scale` gives a plain surface less of the map."""
    w, h = (high[0] - low[0]) * scale, (high[1] - low[1]) * scale
    return [(0, 0), (w, 0), (w, h), (0, h)]


def low_wall(piece, turn, rng):
    """One section of the parapet: a footing, two courses and a heavy coping, all within its box; a grate's opening at its outer end."""
    panel = Panel(turn, WALL['inner'])
    s0, s1 = -half_width(WALL['inner']), half_width(WALL['inner'])
    # The openings stand on the joints at 22.5 degrees and its likes, every other joint of the ring.
    left = s0 + GRATE['half'] if turn == 30 else s0
    right = s1 - GRATE['half'] if turn == 15 else s1
    course(piece, panel, s0, s1, 0, .19, .0, .3, rng, long=(.7, 1.1), push=.012, edge=.018, chip=.05, rough=.02, deep=.08, keep='flrt')
    for y0, y1 in [(.19, .585), (.585, .955)]:
        course(piece, panel, left, right, y0, y1, .085, .4, rng, long=(.48, .85), push=.03, edge=.014, chip=.045, rough=.022, deep=.08, cuts=2,
               shade=(.42, .75))
    course(piece, panel, s0, s1, .955, WALL['height'], .0, .5, rng, long=(.7, 1.1), push=.01, edge=.05, chip=.06, rough=.022, cuts=3,
           keep='flrt', joint=.012, step=.045, shade=(1.3, 1.8))
    # What is seen through the joints.
    beyond = .03
    backing(piece, panel, left - (beyond if left == s0 else 0), right + (beyond if right == s1 else 0), .15, 1.0, .15)


def backing(piece, panel, s0, s1, y0, y1, d):
    piece.add(panel.world([(s0, y0, d), (s1, y0, d), (s1, y1, d), (s0, y1, d)]), [(3, 2, 1, 0)], .25, 0, 'mortar', flat_of((s0, y0), (s1, y1), .35))


def grate(pieces, turn, rng):
    """A barred opening on the joint at `turn`, half in each section: a bed of embers behind crossed iron bars."""
    # Where two sections meet, their faces are a little farther out than at their middles.
    panel = Panel(turn, WALL['inner'] / math.cos(math.radians(STEP / 2)))
    half, low, high = GRATE['half'], GRATE['low'], GRATE['high']
    deep = .3
    for piece, side in zip(pieces, (-1, 1)):
        s0, s1 = (-half, 0) if side < 0 else (0, half)
        # Its sides, its sill, its back, and the embers heaped at the foot.
        x = side * half
        jamb = [(x, low, .07), (x, low, deep), (x, high, deep), (x, high, .07)]
        piece.add(panel.world(jamb), [(0, 1, 2, 3) if side < 0 else (3, 2, 1, 0)], .5, 0, 'soot', flat_of((0, low), (deep, high)))
        piece.add(panel.world([(s0, high, .07), (s1, high, .07), (s1, high, deep), (s0, high, deep)]), [(0, 1, 2, 3)], .5, 0, 'soot', flat_of((s0, 0), (s1, deep)))
        piece.add(panel.world([(s0, low, deep), (s1, low, deep), (s1, high, deep), (s0, high, deep)]), [(3, 2, 1, 0)], .5, 0, 'glow', flat_of((s0, low), (s1, high)))
        n, m = 10, 8
        bed = np.array([(s0 + (s1 - s0) * i / n, low, .06 + (deep - .06) * j / m) for j in range(m + 1) for i in range(n + 1)])
        bed[:, 1] += .05 + .16 * (bed[:, 2] / deep) + .09 * noise(bed, 13, 5)
        piece.add(panel.world(bed), [(j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1)
                                     for j in range(m) for i in range(n)], .8, 0, 'ember', [(p[0], p[2]) for p in bed])
        for k in range(2):
            at = side * (half * (.27 + .5 * k))
            block(piece, panel, (at - .022, low - .02, .1), (at + .022, high + .02, .144), rng, step=.05, edge=.006, chip=.004,
                  rough=.004, cuts=0, mat='iron', shade=(.8, .8), keep='flrk')
        for y in (low + .2, low + .37, low + .54):
            block(piece, panel, (s0, y - .018, .115), (s1, y + .018, .15), rng, step=.05, edge=.005, chip=.004, rough=.003, cuts=0,
                  mat='iron', shade=(.8, .8), keep='ftbk')
    # The bar on the joint itself is the left half's.
    block(pieces[0], panel, (-.022, low - .02, .1), (.022, high + .02, .144), rng, step=.05, edge=.006, chip=.004, rough=.004, cuts=0,
          mat='iron', shade=(.8, .8), keep='flrk')


def spandrel(piece, panel, s0, s1, y0, y1, radius, d):
    """What is seen through the joints of the wall round an arch: a sheet behind it with the arch's half circle left out."""
    inner, outer = [], []
    for k in range(17):
        a = math.pi * k / 16
        c, s = math.cos(a), math.sin(a)
        far = min(((s1 if c > 0 else -s0) / abs(c)) if abs(c) > 1e-6 else math.inf, (y1 - y0) / s if s > 1e-6 else math.inf)
        near = min(radius, far)
        inner.append((c * near, y0 + s * near, d))
        outer.append((c * far, y0 + s * far, d))
    count = len(inner)
    piece.add(panel.world(inner + outer), [(k, k + 1, count + k + 1, count + k) for k in range(count - 1)], .25, 0, 'mortar',
              [(p[0] * .35, p[1] * .35) for p in inner + outer])


def pillar(piece, turn, rng):
    """A pier that stands out of the wall between two arches: plinth, base mouldings, shaft in courses, capital."""
    panel = Panel(turn, ARCADE['pillar'])
    back = ARCADE['back'] - ARCADE['pillar']
    y = ARCADE['foot'] - .03

    def stage(width, high, out, **how):
        nonlocal y
        block(piece, panel, (-width / 2, y, -out), (width / 2, y + high - .008, back), rng, deep=back, ledge=.2, **{'keep': 'flrtb', **how})
        y += high
    stage(1.0, .27, .13, edge=.016, chip=.05, rough=.018, cuts=3)
    stage(.93, .085, .1, edge=.03, chip=.02, cuts=0, step=.05)
    stage(.86, .075, .055, edge=.03, chip=.02, cuts=1, step=.05)
    shaft = ARCADE['spring'] - .42 - y
    rows = 3
    for row in range(rows):
        high = shaft / rows
        if row != 1:
            stage(.76, high, 0, edge=.013, chip=.045, rough=.016, cuts=3, step=.06)
        else:
            split = rng.uniform(-.12, .12)
            for s0, s1 in [(-.38, split - .005), (split + .005, .38)]:
                block(piece, panel, (s0, y, -rng.uniform(-.008, .004)), (s1, y + high - .009, back), rng, deep=back, ledge=.05, edge=.013, chip=.04,
                      rough=.016, cuts=2, step=.06, keep='flrtb')
            y += high
    stage(.83, .07, .035, edge=.028, chip=.02, cuts=0, step=.05)
    stage(.92, .11, .085, edge=.034, chip=.03, cuts=1, step=.05)
    stage(1.04, .2, .15, edge=.016, chip=.055, rough=.02, cuts=3)


def bay(piece, turn, rng):
    """One arch of the arcade: a ring of wedge stones, the wall over it, and the back of its niche."""
    face, back = Panel(turn, ARCADE['face']), Panel(turn, ARCADE['back'])
    s0, s1 = -half_width(ARCADE['back']), half_width(ARCADE['back'])
    spring, inner, outer = ARCADE['spring'], ARCADE['arch'], ARCADE['arch'] + ARCADE['ring']
    count = 9
    for i in range(count):
        a0, a1 = math.pi * i / count, math.pi * (i + 1) / count
        key = i == count // 2
        wedge(piece, face, (0, spring), inner - (.03 if key else 0), outer + (.07 if key else rng.uniform(-.015, .025)), a0, a1,
              -.1 - (.045 if key else rng.uniform(0, .018)), ARCADE['back'] - ARCADE['face'], rng, edge=.014, chip=.04, rough=.016, cuts=2)
    spandrel(piece, face, s0, s1, spring, ARCADE['top'], outer - .1, .1)
    y = spring
    while y < ARCADE['top']:
        high = rng.uniform(.46, .58)
        course(piece, face, s0, s1, y, y + high, 0, .4, rng, long=(.7, 1.2), push=.05, chip=.045, rough=.035, deep=.08, cuts=3, step=.085,
               hole=(0, spring, outer - .06), keep='flrtb')
        y += high
    y = ARCADE['foot'] - .02
    while y < spring + inner:
        high = rng.uniform(.5, .64)
        course(piece, back, s0, s1, y, y + high, 0, .3, rng, long=(.75, 1.25), push=.05, chip=.035, rough=.035, deep=.08, cuts=3, step=.085)
        y += high
    backing(piece, back, s0, s1, ARCADE['foot'], spring + inner + .3, .1)
    # The ledge between the parapet and the arcade.
    course(piece, Panel(turn, 13.47), s0, s1, ARCADE['foot'] - .16, ARCADE['foot'], 0, 1.2, rng, long=(.7, 1.1), chip=.04, keep='ft', step=.12)


def banner(piece, turn, rng):
    """A heavy cloth on an iron rod before an arch, hanging in folds to a torn point."""
    panel = Panel(turn, 13.72)
    width, top, foot, tail = 1.16, 5.95, 2.45, .5
    n, m = 40, 90
    verts, shades = [], []
    for j in range(m + 1):
        t = j / m
        for i in range(n + 1):
            u = i / n * 2 - 1
            low = foot - tail * (1 - abs(u)) + .05 * noise([(u * 3, 0, 0)], 3, 91)[0] - .03 * noise([(u * 9, 0, 0)], 3, 92)[0]
            y = top + (low - top) * t
            narrow = 1 - .045 * math.sin(math.pi * min(1, t * 1.1))
            fold = (.055 * math.sin(u * 7.3 + .5 * math.sin(t * 3.1)) + .028 * math.sin(u * 15.1 + 1.7 + t * 1.3)) * (.35 + .65 * t)
            verts.append((u * width / 2 * narrow + .012 * math.sin(t * 9 + u * 2), y, fold + .03 * math.sin(t * 5)))
            shades.append(t)
    faces = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]
    piece.add(panel.world(verts), faces, shades, 0, 'cloth', [(p[0], p[1]) for p in verts])
    # The cloth's own span, for the emblem painted on it (`materials.py`).
    block(piece, panel, (-width / 2 - .12, top - .02, -.03), (width / 2 + .12, top + .03, .02), rng, step=.08, edge=.012, chip=.006, rough=.004,
          cuts=0, mat='iron', shade=(.8, .8))
    return {'turn': turn, 'radius': 13.72, 'width': width, 'top': top, 'foot': foot - tail}


def brazier(piece, turn, rng):
    """A fire's pedestal within its post: a stepped foot, an eight-sided shaft and a wide bowl, coals heaped in it."""
    a = math.radians(turn)
    at = (POST['ring'] * math.sin(a), POST['ring'] * math.cos(a))
    foot = [(.548, 0), (.548, .16), (.53, .185), (.462, .19), (.462, .27), (.44, .3), (.4, .315), (.385, .345)]
    shaft = [(.35, .355), (.335, .98)]
    collar = [(.345, .99), (.4, 1.0), (.41, 1.03), (.4, 1.08), (.35, 1.095)]
    bowl = [(.36, 1.12), (.41, 1.2), (.455, 1.32), (.47, 1.44), (.475, 1.455), (.54, 1.465), (.548, 1.48), (.548, 1.62), (.5, 1.69), (.45, 1.69),
            (.435, 1.6)]
    lathe(piece, at, foot + shaft + collar + bowl, 8, math.pi / 2, rng, step=.03, chip=.018, rough=.01,
          joints=(.35, .66, 1.1), round_edge=.18, shade=1.35)
    n, rings = 32, 7
    bed = [(at[0], 0, at[1])] + [(at[0] + math.sin(k * math.tau / n) * .45 * r / rings, 0, at[1] + math.cos(k * math.tau / n) * .45 * r / rings)
                                 for r in range(1, rings + 1) for k in range(n)]
    bed = np.array(bed)
    out = np.hypot(bed[:, 0] - at[0], bed[:, 2] - at[1]) / .45
    bed[:, 1] = 1.575 + .07 * (1 - out ** 2) + .05 * noise(bed, 14, 7) * (1 - out ** 4)
    faces = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)]
    faces += [(1 + (r - 1) * n + k, 1 + r * n + k, 1 + r * n + (k + 1) % n, 1 + (r - 1) * n + (k + 1) % n) for r in range(1, rings) for k in range(n)]
    piece.add(bed, faces, .8, 0, 'coal', [(p[0], p[2]) for p in bed])


def octant():
    """The pieces of an eighth of the ring, by name, and what the banner's paint needs to know of it."""
    rng = random.Random(20260713)
    walls = [Piece(f'wall.{i}') for i in range(4)]
    arcades = [Piece(f'arcade.{i}') for i in range(4)]
    for i in range(4):
        low_wall(walls[i], i * STEP, rng)
        bay(arcades[i], i * STEP, rng)
    # The pillars are of the pieces that are mirrored.
    for piece, turn in [(arcades[1], .5), (arcades[1], 1.5), (arcades[2], 2.5)]:
        pillar(piece, turn * STEP, rng)
    grate((walls[1], walls[2]), 22.5, rng)
    cloth = banner(arcades[2], 30, rng)
    stand = Piece('brazier')
    brazier(stand, 0, rng)
    return walls + arcades + [stand], cloth

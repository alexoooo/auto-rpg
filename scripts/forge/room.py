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
ARCADE = {'pillar': 13.66, 'face': 13.98, 'back': 14.62, 'foot': 1.26, 'spring': 3.32, 'top': 7.4, 'arch': 1.22, 'ring': .36}
GRATE = {'half': .35, 'low': .22, 'high': .79, 'frame': .11}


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
    opening = GRATE['half'] + GRATE['frame']
    left = s0 + opening if turn == 30 else s0
    right = s1 - opening if turn == 15 else s1
    course(piece, panel, s0, s1, 0, .19, .0, .3, rng, long=(.8, 1.3), push=.012, edge=.024, chip=.07, rough=.025, cuts=3, deep=.08, keep='flrt', ledge=.2, shade=(1.1, 1.7))
    joints = ()
    for y0, y1 in [(.19, .525), (.525, .86)]:
        joints = course(piece, panel, left, right, y0, y1, .14, .42, rng, long=(.5, 1), push=.04, edge=.03, chip=.05, rough=.026, deep=.1, cuts=4,
               shade=(.95, 1.3), step=.05, below=joints)
    course(piece, panel, s0, s1, .86, WALL['height'], .0, .5, rng, long=(.9, 1.4), push=.02, edge=.022, chip=.1, rough=.03, cuts=7, fall=.12,
           keep='flrtb', ledge=.44, joint=.007, step=.035, shade=(1.9, 3.1), mat='carved')
    # What is seen through the joints.
    backing(piece, panel, left - (.03 if left == s0 else .05), right + (.03 if right == s1 else .05), .15, .95, .215)


def backing(piece, panel, s0, s1, y0, y1, d):
    piece.add(panel.world([(s0, y0, d), (s1, y0, d), (s1, y1, d), (s0, y1, d)]), [(3, 2, 1, 0)], .25, 0, 'mortar', flat_of((s0, y0), (s1, y1), .35))


def core(piece, panel, half, y0, y1, d0, d1):
    """What fills a pier behind its joints, `half` to either side, so that no light passes through them."""
    for a, b in [((-half, d0), (half, d0)), ((half, d0), (half, d1)), ((-half, d1), (-half, d0))]:
        piece.add(panel.world([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])]), [(3, 2, 1, 0)], .25, 0, 'mortar',
                  flat_of((0, y0), (math.dist(a, b), y1), .15))


def buttress(piece, turn, rng):
    """A low pier where two sections of the parapet meet, under its coping and the arcade's pillar."""
    panel = Panel(turn, WALL['inner'] / math.cos(math.radians(STEP / 2)) + .04)
    for half, y0, y1, out in [(.29, 0, .2, 0), (.235, .2, .53, .04), (.235, .53, .85, .04)]:
        block(piece, panel, (-half, y0 + .004, out), (half, y1 - .004, .4), rng, step=.05, edge=.018, chip=.07, rough=.024, cuts=4, deep=.25, keep='flrt')


def grate(pieces, frame, turn, rng):
    """
    A barred opening on the joint at `turn`, half in each section: a bed of embers behind crossed iron bars. Its sill and its
    lintel reach over both sections, so they are of `frame`, a piece that stands for no solid.
    """
    # Where two sections meet, their faces are a little farther out than at their middles.
    panel = Panel(turn, WALL['inner'] / math.cos(math.radians(STEP / 2)))
    half, low, high = GRATE['half'], GRATE['low'], GRATE['high']
    deep = .38
    # Its frame, set before the courses: a sill and a lintel in one stone each, and a jamb to each side.
    wide = half + GRATE['frame']
    how = {'step': .045, 'edge': .014, 'chip': .05, 'rough': .02, 'cuts': 3, 'deep': .14, 'keep': 'flrtb', 'shade': (.75, 1.1)}
    block(frame, panel, (-wide, .195, .07), (wide, low, .36), rng, **how)
    block(frame, panel, (-wide, high, .07), (wide, .855, .36), rng, **how)
    for piece, side in zip(pieces, (-1, 1)):
        s0, s1 = sorted((side * half, side * (wide - .006)))
        block(piece, panel, (s0, low + .006, .08), (s1, high - .006, .36), rng, **how)
    for piece, side in zip(pieces, (-1, 1)):
        s0, s1 = (-half, 0) if side < 0 else (0, half)
        # Its sides, its sill, its back, and the embers heaped at the foot.
        x = side * half
        jamb = [(x, low, .12), (x, low, deep), (x, high, deep), (x, high, .12)]
        piece.add(panel.world(jamb), [(3, 2, 1, 0) if side < 0 else (0, 1, 2, 3)], .5, 0, 'mortar', flat_of((0, low), (deep, high)))
        piece.add(panel.world([(s0, high, .12), (s1, high, .12), (s1, high, deep), (s0, high, deep)]), [(0, 1, 2, 3)], .5, 0, 'mortar', flat_of((s0, 0), (s1, deep)))
        piece.add(panel.world([(s0, low, deep), (s1, low, deep), (s1, high, deep), (s0, high, deep)]), [(3, 2, 1, 0)], .5, 0, 'glow', flat_of((s0, low), (s1, high)))
        n, m = 10, 8
        bed = np.array([(s0 + (s1 - s0) * i / n, low, .12 + (deep - .12) * j / m) for j in range(m + 1) for i in range(n + 1)])
        bed[:, 1] += .05 + .16 * (bed[:, 2] / deep) + .09 * noise(bed, 13, 5)
        piece.add(panel.world(bed), [(j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1)
                                     for j in range(m) for i in range(n)], .8, 0, 'ember', [(p[0], p[2]) for p in bed])
        at = side * half * .53
        block(piece, panel, (at - .026, low - .02, .16), (at + .026, high + .02, .21), rng, step=.05, edge=.006, chip=.004,
              rough=.004, cuts=0, mat='iron', shade=(.8, .8), keep='flrk')
        for y in (low + .12, low + .24, low + .36):
            block(piece, panel, (s0, y - .02, .175), (s1, y + .02, .215), rng, step=.05, edge=.005, chip=.004, rough=.003, cuts=0,
                  mat='iron', shade=(.8, .8), keep='ftbk')
    # The bar on the joint itself is the left half's.
    block(pieces[0], panel, (-.026, low - .02, .16), (.026, high + .02, .21), rng, step=.05, edge=.006, chip=.004, rough=.004, cuts=0,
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
    core(piece, panel, .24, y, ARCADE['spring'], .16, back)

    def stage(width, high, out, **how):
        nonlocal y
        block(piece, panel, (-width / 2, y, -out), (width / 2, y + high - .008, back), rng, deep=back, ledge=.2, **{'keep': 'flrtb', **how})
        y += high
    stage(1.0, .28, .13, edge=.02, chip=.07, rough=.024, cuts=4)
    stage(.87, .13, .065, edge=.03, chip=.04, rough=.012, cuts=2, step=.05)
    shaft = ARCADE['spring'] - .4 - y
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
    stage(.87, .13, .065, edge=.03, chip=.04, rough=.012, cuts=2, step=.05)
    stage(1.04, .27, .15, edge=.02, chip=.075, rough=.026, cuts=4)


def bay(piece, turn, rng):
    """One arch of the arcade: a ring of wedge stones, the wall over it, and the back of its niche."""
    face, back = Panel(turn, ARCADE['face'], STEP), Panel(turn, ARCADE['back'])
    s0, s1 = -half_width(ARCADE['back']), half_width(ARCADE['back'])
    # The wall's stones bond round the corner between two sections: in every other course this one's reach over it. The courses
    # are as high in every section, and none is buried in its neighbour, which would show black where the mirror image stands.
    end, bond = half_width(ARCADE['face']), .3
    rows = random.Random(5)
    over = turn // STEP % 2
    spring, inner, outer = ARCADE['spring'], ARCADE['arch'], ARCADE['arch'] + ARCADE['ring']
    count = 9
    for i in range(count):
        a0, a1 = math.pi * i / count, math.pi * (i + 1) / count
        key = i == count // 2
        wedge(piece, face, (0, spring), inner - (.03 if key else 0), outer + (.07 if key else rng.uniform(-.015, .025)), a0, a1,
              -.1 - (.045 if key else rng.uniform(0, .018)), ARCADE['back'] - ARCADE['face'], rng, edge=.014, chip=.04, rough=.016, cuts=2)
    # A single sheet, it cannot fold round the corner, so it ends there.
    corner = half_width(ARCADE['face'] + .075)
    spandrel(piece, face, -corner, corner, spring, ARCADE['top'], outer - .1, .075)
    y = spring
    while y < ARCADE['top']:
        high = rows.uniform(.44, .62)
        over = 1 - over
        reach = end + (bond if over else -bond)
        course(piece, face, -reach, reach, y, y + high, 0, .4, rng, long=(.7, 1.2), push=.035, edge=.009, chip=.035, rough=.03, deep=.08, cuts=3, step=.075, shade=(.45, 1.1),
               hole=(0, spring, outer - .06), keep='flrtb')
        y += high
    y = ARCADE['foot'] - .12
    while y < spring + inner:
        high = rng.uniform(.5, .64)
        course(piece, back, s0, s1, y, y + high, 0, .3, rng, long=(.75, 1.25), push=.05, edge=.008, chip=.03, rough=.035, deep=.08, cuts=3, step=.085,
               shade=(.32, .6), mat='bay')
        y += high
    backing(piece, back, s0, s1, ARCADE['foot'] - .12, spring + inner + .3, .1)
    # The ledge between the parapet and the arcade, which runs on under both.
    course(piece, Panel(turn, 13.44), s0, s1, ARCADE['foot'] - .2, ARCADE['foot'] - .02, 0, 1.5, rng, long=(.5, .9), chip=.05, rough=.02, keep='ft', step=.08,
           shade=(2.4, 3.6))


def banner(piece, turn, rng):
    """A heavy cloth on an iron rod before a pillar, between two arches, hanging in folds to a torn point."""
    out = 13.4
    panel = Panel(turn, out)
    width, top, foot, tail = 1.2, 5.55, 2.35, .55
    n, m = 40, 90
    verts, shades = [], []
    for j in range(m + 1):
        t = j / m
        for i in range(n + 1):
            u = i / n * 2 - 1
            low = foot - tail * (1 - abs(u)) + .05 * noise([(u * 3, 0, 0)], 3, 91)[0] - .03 * noise([(u * 9, 0, 0)], 3, 92)[0]
            y = top + (low - top) * t
            narrow = 1 - .045 * math.sin(math.pi * min(1, t * 1.1))
            crease = .7 * math.sin(u * 6.4 + .7 * math.sin(t * 2.6)) + .3 * math.sin(u * 13.7 + 1.7 + t * 1.9)
            fold = .1 * crease * (.45 + .55 * t)
            verts.append((u * width / 2 * narrow + .012 * math.sin(t * 9 + u * 2), y, fold + .03 * math.sin(t * 5)))
            shades.append(.72 - .4 * crease)
    faces = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]
    piece.add(panel.world(verts), faces, shades, 0, 'cloth', [(p[0], p[1]) for p in verts])
    # The cloth's own span, for the emblem painted on it (`materials.py`).
    block(piece, panel, (-width / 2 - .16, top - .02, -.05), (width / 2 + .16, top + .045, .02), rng, step=.06, edge=.02, chip=.006, rough=.004,
          cuts=0, mat='iron', shade=(.8, .8))
    for side in (-1, 1):
        end = side * (width / 2 + .18)
        block(piece, panel, (end - .045, top - .035, -.065), (end + .045, top + .06, .035), rng, step=.03, edge=.035, chip=0, rough=.002, cuts=0,
              mat='iron', shade=(.8, .8))
        # The arm that holds the rod off the wall.
        arm = side * width * .32
        block(piece, panel, (arm - .025, top - .035, .02), (arm + .025, top + .03, ARCADE['face'] - out + .1), rng, step=.1, edge=.008, chip=0,
              rough=.003, cuts=0, mat='iron', shade=(.8, .8))
    return {'turn': turn, 'radius': out, 'width': width, 'top': top, 'foot': foot - tail, 'tail': tail}


def brazier(piece, turn, rng):
    """A fire's pedestal within its post: a stepped foot, an eight-sided shaft and a wide bowl whose lip slopes to the fire, coals heaped in it."""
    a = math.radians(turn)
    at = (POST['ring'] * math.sin(a), POST['ring'] * math.cos(a))
    foot = [(.48, 0), (.48, .15), (.465, .17), (.42, .175), (.44, .2), (.45, .24), (.44, .29), (.4, .315), (.365, .325)]
    shaft = [(.36, .335), (.325, .96)]
    collar = [(.33, .965), (.38, .975), (.39, 1.0), (.39, 1.05), (.375, 1.065), (.345, 1.075)]
    bowl = [(.345, 1.095), (.37, 1.12), (.42, 1.155), (.475, 1.2), (.49, 1.215), (.49, 1.315), (.475, 1.325), (.52, 1.335), (.545, 1.345), (.549, 1.36),
            (.549, 1.46), (.535, 1.475), (.47, 1.485), (.45, 1.41)]
    lathe(piece, at, foot + shaft + collar + bowl, 8, math.pi / 2, rng, step=.018, chip=.02, rough=.004, knocks=.03,
          joints=(1.085,), round_edge=.05, shade=1.7, mat='brazier')
    n, rings = 32, 7
    bed = [(at[0], 0, at[1])] + [(at[0] + math.sin(k * math.tau / n) * .45 * r / rings, 0, at[1] + math.cos(k * math.tau / n) * .45 * r / rings)
                                 for r in range(1, rings + 1) for k in range(n)]
    bed = np.array(bed)
    out = np.hypot(bed[:, 0] - at[0], bed[:, 2] - at[1]) / .45
    bed[:, 1] = 1.385 + .07 * (1 - out ** 2) + .05 * noise(bed, 14, 7) * (1 - out ** 4)
    faces = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)]
    faces += [(1 + (r - 1) * n + k, 1 + r * n + k, 1 + r * n + (k + 1) % n, 1 + (r - 1) * n + (k + 1) % n) for r in range(1, rings) for k in range(n)]
    piece.add(bed, faces, .8, 0, 'coal', [(p[0], p[2]) for p in bed])


def coals(piece, turn, rng):
    """What burns in a bowl, heaped over its rim, where no body reaches: lumps between which the fire shows."""
    panel = Panel(turn, POST['ring'])
    count = 34
    for i in range(count):
        out, way = .4 * math.sqrt((i + .5) / count), i * 2.399963
        s, d, y = out * math.cos(way), out * math.sin(way), 1.41 + .15 * (1 - (out / .4) ** 2)
        half = [rng.uniform(.05, .085) for _ in range(3)]
        block(piece, panel, (s - half[0], y - half[1], d - half[2]), (s + half[0], y + half[1], d + half[2]), rng, step=.035, edge=.03, chip=.03,
              rough=.02, cuts=5, mat='coal', keep='flrtk')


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
        if turn != 1.5:
            buttress(piece, turn * STEP, rng)
    grate((walls[1], walls[2]), arcades[1], 22.5, rng)
    cloth = banner(arcades[2], 2.5 * STEP, rng)
    stand = Piece('brazier')
    brazier(stand, 0, rng)
    heap = Piece('coals')
    coals(heap, 0, rng)
    return walls + arcades + [stand, heap], cloth

"""
The Crypt's stonework, of the Forge's worn blocks (`scripts/forge/stone.py`): walls of coursed stone on a stepped plinth, deep
arches between piers, a breach, a tomb, large paving slabs and an iron fire basket.

A wall is laid in a panel's frame (s, y, d): metres along it, up, and into the rock behind it. Nothing stands out of d = 0,
where the floor ends and the wall's own solid begins, so that no body meets a stone the game does not know of.
"""
import math
import bmesh
import bpy
import numpy as np
from mathutils.geometry import delaunay_2d_cdt
from floor import Sheet, area, clump, densify, split
from stone import Panel, Piece, block, course, lathe, noise, ramp, wedge
from surface import SPAN

# Heights, m: the foot, the plinth's ledge, an arch's spring, the coping's foot and the wall's top (`WALL_HEIGHT` in
# `src/game/dungeon/fog.ts`); and where the walls between the camera and the floor are cut (`CUTAWAY` in `reference-look.ts`).
FOOT, LEDGE, SPRING, COPING, TOP = .2, .62, 1.49, 2.62, 2.86
# An arch's inner radius and how wide its ring of stones is; how deep the rock is, and how deep a niche goes: the fog takes what is
# deeper for the rock beyond (`FOG_SAMPLE`, `src/game/dungeon/fog.ts`).
ARCH, RING = .82, .28
THICK, NICHE = 1.0, .7
# How deep the rough core lies that is seen where a wall's facing has fallen.
BROKEN = .26
# Where a near wall is cut away (`CUTAWAY` in `reference-look.ts`), just over the ledge: nothing behind the stones begins lower.
CUT = LEDGE + .01
# How far behind the wall's front its parts stand: the plinth's shaft, a pier, an arch's ring and the wall between.
DADO, PIER, RINGED, FACE = .08, .05, .11, .18

# How far one stretch's stones run in behind the next one's.
BEHIND = .05

# Half the joint between two slabs, how thick a slab is, and how deep the earth between them lies, m: under the lowest slab's face.
GAP, SLAB, BED = .009, .1, -.045

ROUGH = {'edge': .012, 'chip': .035, 'rough': .02, 'cuts': 3, 'rim': .016, 'step': .14}
CUTSTONE = {'edge': .01, 'chip': .02, 'rough': .012, 'cuts': 2, 'rim': .016, 'step': .15}
# An arch's stones, whose courses run true.
SQUARE = {'edge': .008, 'chip': .018, 'rough': .008, 'cuts': 2, 'rim': .011, 'step': .075}


def plinth(piece, panel, s0, s1, rng):
    """The stepped foot of a wall: a footing, a course set back and a heavy ledge."""
    course(piece, panel, s0, s1, 0, FOOT, 0, .4, rng, long=(.55, 1), push=.008, deep=.14, ledge=.2, keep='flrt', shade=(.5, .75), **ROUGH)
    joints = course(piece, panel, s0, s1, FOOT, .45, DADO, .4, rng, long=(.4, .75), push=0, deep=.1, keep='flrt', shade=(.45, .8), **{**ROUGH, 'cuts': 1, 'chip': .015})
    ledge(piece, panel, s0, s1, 0, rng, joints)
    core(piece, panel, s0 + .08, s1 - .08, BED, LEDGE - .03, DADO + .09)


def ledge(piece, panel, s0, s1, front, rng, below=()):
    """The plinth's heavy stones, from `front` through to the stones of the wall's back: a niche's floor, and the top of a wall that is cut away."""
    course(piece, panel, s0, s1, .45, LEDGE, front, THICK - .045, rng, long=(.6, 1.1), push=0, keep='flrtbk', deep=THICK, ledge=THICK, below=below,
           shade=(.65, .95), **{**CUTSTONE, 'cuts': 0, 'edge': .007, 'chip': .009, 'rough': .007})
    bed(piece, panel, s0, s1, LEDGE - .045, front)


def core(piece, panel, s0, s1, y0, y1, d, light=.2):
    """What is seen through the joints: a dark sheet behind the stones, or where it is wider than a joint, one as `light` as stone in shadow."""
    piece.add(panel.world([(s0, y0, d), (s1, y0, d), (s1, y1, d), (s0, y1, d)]), [(3, 2, 1, 0)], light, 0, 'stone', [(0, 0), (s1 - s0, 0), (s1 - s0, y1 - y0), (0, y1 - y0)])


def bed(piece, panel, s0, s1, y, front):
    """What is seen through the joints of stones that lie flat: a sheet of dirt under them."""
    d0, d1 = front + .06, THICK - .06
    piece.add(panel.world([(s0, y, d0), (s1, y, d0), (s1, y, d1), (s0, y, d1)]), [(3, 2, 1, 0)], .5, 0, 'stone', [(0, 0), (s1 - s0, 0), (s1 - s0, d1 - d0), (0, d1 - d0)])


def coping(piece, panel, s0, s1, rng):
    """The heavy stones along the wall's top, as deep as the wall. Little rubs them up there."""
    before = len(piece.wears)
    course(piece, panel, s0, s1, COPING, TOP, 0, THICK, rng, long=(.8, 1.4), push=.02, keep='flrtbk', deep=THICK, ledge=THICK, fall=.02, shade=(.55, .85), joint=.012,
           **{**ROUGH, 'cuts': 0, 'chip': .005, 'edge': .016, 'rough': .009, 'rim': .016})
    for wear in piece.wears[before:]:
        wear *= .3
    bed(piece, panel, s0, s1, TOP - .1, 0)


# The stones of a wall's back and ends, which are seen only from outside the room and where the camera's side is cut away.
PLAIN = {'long': (.7, 1.1), 'step': .3, 'rim': None, 'push': .02, 'cuts': 1, 'thick': .1, 'shade': (.42, .7)}


def outside(piece, panel, s0, s1, rng, corner=.06):
    """
    A wall's back, as high as the wall and flat. All of it stands inside its own rock, as the
    fog shows a stone by the cell it is in. Its sheets stop `corner` m short of its ends, behind the stones there or round a corner.
    """
    # Its top lies a little under the ledge's own stones, and runs in below them.
    courses(piece, panel, s0, s1, 0, LEDGE - .02, .04, rng, ledge=.3, **{**PLAIN, 'thick': .3})
    courses(piece, panel, s0, s1, LEDGE, TOP - .02, .04, rng, **PLAIN)
    core(piece, panel, s0 + corner, s1 - corner, BED, LEDGE - .03, .12, .36)
    core(piece, panel, s0 + corner, s1 - corner, CUT, TOP - .04, .12, .36)


def end(piece, panel, s0, s1, d, rng):
    """What closes a wall's end `d` m in from the panel, between its face and its back, over the cut (`CUT`): none of it stands on a low wall's top.

    Its stones stand no deeper than what is seen through its joints: behind that the cut would show the wall's own."""
    courses(piece, panel, s0, s1, CUT, TOP - .02, d, rng, **{**PLAIN, 'long': (.28, .5), 'step': .12, 'push': .025, 'cuts': 0, 'rough': .006, 'edge': .008, 'chip': .014, 'joint': .014, 'shade': (.46, .8)})
    core(piece, panel, s0 - .02, s1 + .02, CUT, TOP - .04, d + .042, .36)


def courses(piece, panel, s0, s1, y0, y1, d, rng, *, thick=.4, high=.32, **how):
    """A wall face of coursed stone `thick` m deep, each course about `high`, no joint over another."""
    rows = max(1, round((y1 - y0) / high))
    joints = ()
    for row in range(rows):
        a, b = y0 + (y1 - y0) * row / rows, y0 + (y1 - y0) * (row + 1) / rows
        joints = course(piece, panel, s0, s1, a, b, d, d + thick, rng, below=joints, **{'long': (.38, .8), 'push': .045, 'deep': .09, 'keep': 'flrtb', 'shade': (.42, .85), **ROUGH, **how})


def wall(piece, panel, s0, s1, rng):
    """A plain stretch from the ledge to the coping."""
    courses(piece, panel, s0, s1, LEDGE, COPING, FACE - .03, rng)
    core(piece, panel, s0 + .06, s1 - .06, CUT, TOP - .04, FACE + .1)


def pier(piece, panel, s0, s1, rng):
    """A pier between two arches: a base in two steps, a shaft of cut stone and a capital that carries the coping."""
    y = LEDGE

    def stage(out, high, front, **how):
        nonlocal y
        block(piece, panel, (s0 - out, y + .003, front), (s1 + out, y + high - .003, .6), rng, deep=.55, **{'ledge': .2, 'shade': (.6, .95), **CUTSTONE, **how})
        y += high
    stage(.0, .2, .0, cuts=4, chip=.05)
    stage(-.015, .085, .022, edge=.024)
    shaft = COPING - .3 - y
    for row in range(4):
        middle = (s0 + s1) / 2 + rng.uniform(-.09, .09)
        if row % 2 and s1 - s0 > .75:
            for a, b in [(s0 + .03, middle - .003), (middle + .003, s1 - .03)]:
                block(piece, panel, (a, y + .003, PIER + rng.uniform(0, .012)), (b, y + shaft / 4 - .003, .6), rng, deep=.5, ledge=.06, shade=(.55, .95), **CUTSTONE)
            y += shaft / 4
        else:
            stage(-.03, shaft / 4, PIER + rng.uniform(0, .01), ledge=.06)
    stage(-.015, .085, .022, edge=.024)
    stage(.0, COPING - y, .0, cuts=4, chip=.05)
    core(piece, panel, s0 + .08, s1 - .08, CUT, TOP - .04, .15, .6)


def arch(piece, panel, centre, rng):
    """A deep niche from the ledge up: its jambs, a ring of wedge stones, the wall over them and its back in shadow."""
    inner, outer = ARCH, ARCH + RING
    for side in (-1, 1):
        # It runs in behind the pier beside it, as does the wall over the ring.
        s0, s1 = sorted((centre + side * inner, centre + side * (outer + BEHIND)))
        y = LEDGE
        # Each course is one stone or two from front to back, and every other one reaches past its neighbours.
        for row, (high, out) in enumerate([(.15, .06), (.06, .03), (.18, 0), (.18, 0), (.18, 0), (SPRING - LEDGE - .75, .016)]):
            front, back = RINGED - out, NICHE
            middle = front + (back - front) * (.36 if row % 2 else .62)
            for a, b in [(front, middle), (middle, back)] if out == 0 else [(front, back)]:
                block(piece, panel, (s0 - (out if side > 0 else 0), y + .003, a + (.003 if a > front else 0)), (s1 + (out if side < 0 else 0), y + high - .003, b - .003), rng,
                      shade=(.6, .95), keep='flrtb', ledge=NICHE, **SQUARE)
            y += high
    count = 9
    for i in range(count):
        key = i == count // 2
        wedge(piece, panel, (centre, SPRING), inner - (.02 if key else 0), outer + (.045 if key else rng.uniform(-.01, .02)),
              math.pi * i / count - (.03 if i == 0 else 0), math.pi * (i + 1) / count + (.03 if i == count - 1 else 0), RINGED - (.024 if key else rng.uniform(0, .02)), NICHE, rng, **{**SQUARE, 'step': .1, 'cuts': 1, 'chip': .02})
    # Behind the ring, for what is seen through its joints.
    ring = [(centre + (inner + .06) * math.cos(a), SPRING + (inner + .06) * math.sin(a)) for a in np.linspace(0, math.pi, 19)]
    piece.add(panel.world([(s, y, d) for s, y in ring for d in (RINGED + .03, NICHE + .1)]), [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(18)], .6, 0, 'stone',
              [(.12 * i, d) for i in range(19) for d in (0, .6)])
    # The wall over the ring: its stones are left out where the arch is.
    s0, s1 = centre - outer - BEHIND, centre + outer + BEHIND
    rows = 3
    for row in range(rows):
        a, b = SPRING + (COPING - SPRING) * row / rows, SPRING + (COPING - SPRING) * (row + 1) / rows
        course(piece, panel, s0, s1, a, b, FACE, FACE + .3, rng, long=(.35, .6), push=.03, deep=.09, hole=(centre, SPRING, outer - .05), keep='flrtb', shade=(.42, .8), **ROUGH)
    courses(piece, panel, centre - inner - .05, centre + inner + .05, LEDGE - .05, SPRING + inner + .08, NICHE, rng, shade=(.4, .7), cuts=1, chip=.014)
    core(piece, panel, centre - outer, centre + outer, CUT, TOP - .04, NICHE + .09, .6)


def stones(piece, panel, places, rng, shade=(.8, 1.1), tall=(.4, .75), lean=.3):
    """Broken pieces of cut stone: each of `places` is (s, foot, d, size), `tall` how high they are as shares of that, and `lean` how
    far one may lie out of level, rad."""
    for s, y, d, size in places:
        x, _, z = panel.world([(s, 0, d)])[0]
        shard(piece, (x, y, z), size, size * rng.uniform(*tall), rng.uniform(*shade), rng.uniform(-lean, lean), rng)


def shard(piece, at, size, high, shade, lean, rng):
    """A piece broken off a stone, `size` m across and `high`, its foot at `at`: flat breaks that meet in sharp edges, the edges a little worn."""
    made = bmesh.new()
    turn = rng.uniform(0, math.tau)
    count = rng.choice((3, 4, 4, 5) if size < .18 else (5, 6, 7))
    # Its few corners run from its foot to its top, each break leaning its own way.
    for i in range(count):
        a = math.tau * (i + rng.uniform(-.3, .3)) / count
        out = size / 2 * rng.uniform(.75, 1.25)
        for low, wide in [(0, rng.uniform(.85, 1.05)), (rng.uniform(.5, .8), rng.uniform(.9, 1.08)), (1, rng.uniform(.72, .98))]:
            made.verts.new((out * wide * math.cos(a), high * (low + rng.uniform(-.12, .04) * low), .75 * out * wide * math.sin(a)))
    hull = bmesh.ops.convex_hull(made, input=made.verts)
    bmesh.ops.delete(made, geom=[v for v in hull['geom_interior'] if isinstance(v, bmesh.types.BMVert)], context='VERTS')
    bmesh.ops.dissolve_limit(made, angle_limit=.3, verts=made.verts, edges=made.edges)
    faced = set(made.faces)
    # A crumb's are too short to be seen worn.
    if size > .12:
        bmesh.ops.bevel(made, geom=list(made.edges), offset=min(.012, .05 * size), segments=1, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(made, faces=made.faces)
    tilt, side = math.sin(lean), rng.uniform(0, math.tau)
    c, q = math.cos(turn), math.sin(turn)

    def placed(v):
        x, y, z = v
        y += tilt * (x * math.cos(side) + z * math.sin(side))
        return at[0] + x * c - z * q, at[1] + y, at[2] + x * q + z * c
    edges = set(made.faces) - faced
    for f in made.faces:
        n = f.normal
        # Each break lies on the stone's map as if it were level.
        along = n.orthogonal().normalized()
        across = n.cross(along)
        corners = [v.co for v in f.verts]
        piece.add([placed(v) for v in corners], [tuple(range(len(corners)))], shade * rng.uniform(.9, 1.1), .8 if f in edges else 0, 'stone',
                  [(v.dot(along), v.dot(across)) for v in corners])
    made.free()


def breach(piece, panel, s0, s1, rng):
    """A stretch where the wall's facing has fallen from the ledge up: ragged stones round the rough core behind it, and the heap of them on the ledge."""
    half = (s1 - s0) / 2 - .24
    middle = (s0 + s1) / 2
    y = LEDGE
    rows = [.3, .28, .3, .32]
    for row, high in enumerate(rows):
        ragged = half * math.sqrt(max(0, 1 - (y / 2.05) ** 2.5)) if y < 2.05 else 0
        for side in (-1, 1):
            # What still stands is toothed as it was bonded: every other course reaches farther in.
            tooth = rng.uniform(.03, .1) * (1 if (row + side) % 2 else -1)
            a, b = sorted((middle + side * max(0, ragged + tooth), s1 if side > 0 else s0))
            if b - a > .09:
                course(piece, panel, a, b, y, y + high, FACE - .04, BROKEN + .1, rng, long=(.24, .5), push=.03, keep='flrtb', deep=.3, shade=(.42, .85),
                       **{**ROUGH, 'cuts': 7, 'chip': .06, 'step': .08})
        y += high
    courses(piece, panel, s0, s1, y, COPING, FACE - .03, rng)
    courses(piece, panel, s0 - .02, s1 + .02, CUT, COPING, BROKEN - .03, rng, high=.21, long=(.22, .46), push=.035, deep=.2, shade=(.35, .6), **{**ROUGH, 'cuts': 6})
    core(piece, panel, s0 - .02, s1 + .02, CUT, TOP - .04, BROKEN + .12)
    heap = []
    for i in range(90):
        s, d = middle + rng.gauss(0, .5) * half, rng.uniform(.03, BROKEN)
        size = rng.uniform(.26, .38) if i < 9 else rng.uniform(.13, .22) if i < 26 else rng.uniform(.03, .1)
        off = abs(s - middle) / half
        if size < .12:
            # Crumbs lie all along it.
            s, off = rng.uniform(s0 + .06, s1 - .06), .97
        if off > 1 or d - size * .4 < .015:
            continue
        heap.append((s, LEDGE + max(0, .2 * (1 - off ** 2) * ramp(d, 0, .2) * rng.uniform(0, 1) * (i > 8) - .01), d, size))
    stones(piece, panel, heap, rng, tall=(.25, .45), lean=.3)


def lintel(piece, panel, s0, s1, y0, rng):
    """The stones over a doorway, from one face of the wall to the other."""
    count = 9
    for i in range(count):
        a, b = s0 + (s1 - s0) * i / count, s0 + (s1 - s0) * (i + 1) / count
        block(piece, panel, (a + .003, y0, .02 + rng.uniform(0, .02)), (b - .003, TOP - rng.uniform(0, .02), THICK - .02), rng, keep='flrtbk', shade=(.55, .9), **CUTSTONE)


def tomb(piece, centre, rng):
    """A carved sarcophagus 2.5 m long, 1.15 m deep and 1.1 m high about `centre` (x, z), a sword laid on its lid."""
    at = Panel(0, 0)
    x, z = centre

    def stone(half, y0, y1, deep, **how):
        block(piece, at, (x - half, y0, z - deep), (x + half, y1, z + deep), rng, mat='tomb', keep='flrtk', **{'shade': (.75, .9), **CUTSTONE, 'rough': .006, 'chip': .025, **how})
    stone(1.25, 0, .16, .575, cuts=5, chip=.05)
    stone(1.19, .16, .27, .52, edge=.03)
    stone(1.09, .27, .84, .44)
    stone(1.17, .84, .94, .52, edge=.03)
    stone(1.25, .94, 1.02, .575, cuts=4, chip=.04)
    stone(1.06, 1.02, 1.055, .42, edge=.012)
    for side in (-1, 1):
        for s in (-1.02, -.52, 0, .52, 1.02):
            block(piece, at, (x + s - .045, .28, z + side * .47 - .035), (x + s + .045, .84, z + side * .47 + .035), rng, mat='tomb', keep='flrk', shade=(.8, .95), **{**CUTSTONE, 'rough': .004, 'chip': .012})
        for s in (-.77, -.26, .26, .77):
            for a, b, c, d in [(-.17, .36, .17, .39), (-.17, .73, .17, .76), (-.17, .39, -.14, .73), (.14, .39, .17, .73)]:
                block(piece, at, (x + s + a, b, z + side * .45 - .014), (x + s + c, d, z + side * .45 + .014), rng, mat='tomb', keep='flrtkb', shade=(.7, .85), step=.1, edge=.004, chip=.006, rough=.002, cuts=0)
            for turn in (45, -45):
                bar = Piece('bar')
                block(bar, Panel(0, 0), (-.13, -.014, -.012), (.13, .014, .012), rng, mat='tomb', keep='flrtkb', shade=(.7, .85), step=.1, edge=.004, chip=.004, rough=.002, cuts=0)
                c, q = math.cos(math.radians(turn)), math.sin(math.radians(turn))
                for v in bar.verts:
                    v[:, 0], v[:, 1] = v[:, 0] * c - v[:, 1] * q + x + s, v[:, 0] * q + v[:, 1] * c + .56
                    v[:, 2] += z + side * .45
                piece.merge(bar)
    for low, high in [((-.95, -.035), (.5, .035)), ((-.5, -.2), (-.44, .2)), ((-1.0, -.055), (-.9, .055))]:
        block(piece, at, (x + low[0], 1.05, z + low[1]), (x + high[0], 1.095, z + high[1]), rng, mat='tomb', keep='flrtk', shade=(.8, .95), step=.06, edge=.012, chip=.008, rough=.003, cuts=0)


def tube(piece, points, radius, mat, sides=6, shade=.8, closed=False):
    """A round bar along `points`; `radius` may be one for each."""
    p = np.asarray(points, dtype=float)
    r = np.broadcast_to(radius, (len(p),))
    ahead = np.roll(p, -1, axis=0) - np.roll(p, 1, axis=0) if closed else np.gradient(p, axis=0)
    ahead /= np.linalg.norm(ahead, axis=1, keepdims=True)
    verts, flat = [], []
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    for q, way, wide, along in zip(p, ahead, r, run):
        side = np.cross(way, (0, 1, 0) if abs(way[1]) < .9 else (1, 0, 0))
        side /= np.linalg.norm(side)
        up = np.cross(side, way)
        for k in range(sides):
            a = math.tau * k / sides
            verts.append(q + wide * (math.cos(a) * side + math.sin(a) * up))
            flat.append((wide * a, along))
    count = len(p)
    faces = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) % count * sides + (k + 1) % sides, (i + 1) % count * sides + k)
             for i in range(count if closed else count - 1) for k in range(sides)]
    piece.add(verts, faces, shade, 0, mat, flat)


def root(piece, panel, points, radius, rng):
    """A root that hangs on a wall through `points` (s, y, d), thinning to its end, and never out of the wall."""
    fine = []
    for (a, b) in zip(points, points[1:]):
        fine += [tuple(np.array(a) + (np.array(b) - np.array(a)) * k / 8) for k in range(8)]
    fine = np.array(fine + [points[-1]])
    for _ in range(14):
        fine[1:-1] = (fine[:-2] + 2 * fine[1:-1] + fine[2:]) / 4
    share = np.linspace(0, 1, len(fine))
    wide = radius * (1 - .8 * share) * (.85 + .3 * noise(fine, 9, rng.randrange(1, 9999)))
    fine[:, 0] += .05 * (noise(fine, 5, rng.randrange(1, 9999)) - .5)
    fine[:, 2] = np.maximum(fine[:, 2], wide + .004)
    tube(piece, panel.world(fine), wide, 'root', 8, rng.uniform(.6, .95))


# A fire's fittings are built about its flame: how far under it the bowl's rim and its lowest hoop are.
RIM, KEEL = -.13, -.38


def bowl(iron, coal, rng):
    """An iron basket of hoops and bars, and the coals heaped in it."""
    def wide(y):
        return .11 + .115 * math.sin(min(1, (y - KEEL + .03) / .28) * math.pi / 2)
    for y, r in [(KEEL, .016), (-.255, .015), (RIM, .027)]:
        tube(iron, [(wide(y) * math.cos(a), y, wide(y) * math.sin(a)) for a in np.linspace(0, math.tau, 24, endpoint=False)], r, 'iron', 8, .16, True)
    for k in range(10):
        a = math.tau * k / 10
        line = [(wide(y) * math.cos(a), y, wide(y) * math.sin(a)) for y in np.linspace(KEEL - .03, RIM, 7)]
        line.append(((wide(RIM) + .02) * math.cos(a), RIM + .065, (wide(RIM) + .02) * math.sin(a)))
        tube(iron, line, [.017] * 7 + [.012], 'iron', 6, .14)
    count = 40
    for i in range(count):
        out, way = .185 * math.sqrt((i + .5) / count), i * 2.399963
        size = rng.uniform(.045, .075)
        low = -.39 if out > .12 else -.33
        for y in (low + rng.uniform(0, .06), -.23 + .08 * (1 - (out / .185) ** 2)):
            place = (out * math.cos(way) * (.55 if y < -.28 else 1), y, out * math.sin(way) * (.55 if y < -.28 else 1))
            block(coal, Panel(rng.uniform(0, 360), 0), (-size / 2, -size / 2, -size / 2), (size / 2, size / 2, size / 2), rng, step=.03, edge=.012, chip=.015, rough=.012, cuts=3, mat='ember', keep='flrtkb')
            coal.verts[-1][:] += place


def ember(places):
    """How hot a coal is where it is seen: cold crusts on the heap, fire between them."""
    return .03 + ramp(noise(places, 30, 3), .46, .74) * (1.25 - ramp(places[:, 2], -.25, -.09) * .5)


def sooted(places, fires):
    """How much of its lightness stone keeps at `places` (x, z turned, y) over the `fires`' flames, each (x, z turned, y): soot runs up from them."""
    left = np.ones(len(places))
    for x, z, y in fires:
        aside = np.hypot(places[:, 0] - x, places[:, 1] - z) * (1 + .5 * (noise(places, 5, 21) - .5))
        left -= .6 * ramp(places[:, 2], y - .1, y + .7) * (1 - ramp(aside, .3, .75 + .2 * np.clip(places[:, 2] - y, 0, 1)))
    return np.maximum(left, .25)


def basket(iron, coal, foot, rng):
    """A fire basket on a stem that stands `foot` m under its flame."""
    lathe(iron, (0, 0), [(.155, -foot), (.155, .03 - foot), (.125, .05 - foot), (.125, .08 - foot), (.09, .11 - foot), (.06, .19 - foot), (.05, .27 - foot), (.075, .285 - foot),
                         (.075, .31 - foot), (.05, .325 - foot), (.06, -.43), (.12, KEEL - .02)], 6, 0, rng, step=.03, fine=4, bevel=.3, chip=.006, rough=.004, mat='iron', shade=.5)
    bowl(iron, coal, rng)


def bracket(iron, coal, back, rng):
    """A fire basket on an arm from a wall whose face is `back` m behind its flame."""
    lathe(iron, (0, 0), [(.02, -.5), (.05, -.47), (.045, -.45), (.09, -.43), (.11, KEEL - .025)], 8, 0, rng, step=.03, fine=2, chip=.006, rough=.006, mat='iron', shade=.62)
    block(iron, Panel(0, 0), (-.075, -.86, back - .03), (.075, -.36, back + .01), rng, step=.08, edge=.008, chip=.006, rough=.003, cuts=0, mat='iron', keep='flrtb', shade=(.7, .8))
    tube(iron, [(0, -.46, 0), (0, -.5, back * .35), (0, -.6, back * .75), (0, -.78, back - .02)], .02, 'iron', 6, .8)
    tube(iron, [(0, -.44, .05), (0, -.43, back * .6), (0, -.44, back - .02)], .016, 'iron', 6, .8)
    bowl(iron, coal, rng)


def cast(ring, rng):
    """What a paving stone is as it is cut: its middle, how it lies out of level, its colour, and how its map is turned and shifted."""
    light, warm = rng.uniform(.5, .74), rng.uniform(-.04, .04)
    a = rng.uniform(0, math.tau)
    return (np.mean(ring, axis=0), np.array([rng.gauss(0, .006), rng.gauss(0, .006)]), light * np.array([1 + warm, 1, 1 - warm]),
            np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]), np.array([rng.uniform(0, 7), rng.uniform(0, 7)]))


def apart(p, ring):
    """How far each of the places `p` is from the outline `ring`, m."""
    a = np.array(ring)
    along = np.roll(a, -1, axis=0) - a
    share = np.clip(np.einsum('pes,es->pe', p[:, None] - a[None], along) / np.maximum((along ** 2).sum(axis=1), 1e-9), 0, 1)
    return np.linalg.norm(p[:, None] - a[None] - share[:, :, None] * along[None], axis=2).min(axis=1)


def flag(sheet, moss, ring, rng, top, shelter, damp, stone, whole):
    """
    A thick paving stone: its sides, the broken edge that wheels and feet have knocked pieces out of, paler than its face, and the
    face, a hair out of level. Each meets the next in a hard line. Its sides lie on the stone's map as if folded out flat. `stone` is
    what it was cut as (`cast`), which the two sides of a crack share, and `whole` the outline it had before it cracked: a crack's own
    edges are little worn.
    """
    p = np.array(densify(ring, .026))
    half = area(ring) / np.linalg.norm(np.roll(p, -1, axis=0) - p, axis=1).sum()
    # Its corners are worn round, a small piece's less.
    for _ in range(min(5, round(16 * half))):
        p = p / 2 + (np.roll(p, 1, axis=0) + np.roll(p, -1, axis=0)) / 4
    ahead, behind = np.roll(p, -1, axis=0) - p, p - np.roll(p, 1, axis=0)
    along = ahead + behind
    # Evened, so that a corner is rounded and no two of its insets cross.
    for _ in range(2):
        along = along + np.roll(along, 1, axis=0) + np.roll(along, -1, axis=0)
    along /= np.maximum(np.linalg.norm(along, axis=1, keepdims=True), 1e-9)
    inward = np.stack([-along[:, 1], along[:, 0]], axis=1)
    if np.sum((p.mean(axis=0) - p) * inward) < 0:
        inward = -inward
    seed = rng.randrange(1, 9999)
    at = np.stack([p[:, 0], np.zeros(len(p)), p[:, 1]], axis=1)
    # Its rim has come off in pieces, from a thumb's width to a hand's length, each as deep as it will, and here and there a large one.
    run = np.cumsum(np.linalg.norm(ahead, axis=1))
    ends = np.cumsum([.025 * 9 ** rng.random() for _ in range(int(run[-1] / .025) + 2)])
    chunk = np.searchsorted(ends, run)
    deep = np.array([max(0, 1.7 * rng.random() - .6) for _ in ends])[chunk]
    notch = chunk != np.roll(chunk, 1)
    gone = ramp(noise(at, 5, seed), .6, .68)
    worn = 1 - .72 * ramp(apart(p, whole), .025, .07)
    broken = np.minimum(worn * (.014 + .014 * deep + .008 * noise(at, 40, seed + 3) + .01 * gone + .006 * notch), .3 * half)
    fallen = worn * (.036 + .012 * deep)
    # Each piece came off in one flat break, which leans its own way.
    lean = np.arctan2(broken, fallen) + np.array([rng.uniform(-.2, .2) for _ in ends])[chunk]
    out, up = np.cos(lean), np.sin(lean)
    middle, slope, colour, turn, shift = stone
    light = colour[1]
    grown = ramp(noise(at, .8, 77) + .35 * damp(p), .34, .68)[:, None]
    dirt, green = np.array([.5, .43, .35]), np.array([.42, .52, .15])
    foot = light * (dirt * (1 - grown) + green * grown)
    # Greyer than the light that falls on them, which is a flame's.
    fresh = colour * (.94, 1, 1.18) * ((1.05 + 1.1 * noise(at, 34, seed + 5)) * (1 - .6 * notch))[:, None]
    # Dirt lies no higher than the earth: what lies on the paving is bare down its side.
    bare = ramp(top - fallen, BED, 0)[:, None]
    foot = foot * (1 - bare) + fresh * .55 * bare
    count = len(p)
    places, normals, colours, maps = [], [], [], []

    def line(inset, down, out, up, paint, spread=0):
        """One line round the stone, `inset` from its outline and `down` from its face, its normal `out` and `up`."""
        points = p + inward * np.reshape(inset, (-1, 1))
        level = top - down + (points - middle) @ slope
        paint = np.broadcast_to(paint, (count, 3)) * shelter(points)[:, None]
        for q, y, inn, o, u, c, f in zip(points, level, inward, np.broadcast_to(out, count), np.broadcast_to(up, count), paint, points - inward * spread):
            places.append((q[0], y, q[1]))
            normals.append((-inn[0] * o - slope[0], u, -inn[1] * o - slope[1]))
            colours.append(c)
            maps.append(tuple((turn @ f + shift) / SPAN))
    none = np.zeros(count)
    line(none, SLAB, 1, .05, foot * .6, SLAB)
    line(none, fallen, 1, .05, foot, .03)
    line(none, fallen, out, up, fresh * .65, .03)
    line(broken, 0, out, up, fresh)
    line(broken, 0, 0, 1, colour * (.8 + .3 * noise(at, 9, seed + 6)[:, None]))
    inner = p + inward * np.minimum(broken + .05 + .06 * noise(at, 5, seed + 7), .75 * half)[:, None]
    line(np.sum((inner - p) * inward, axis=1), 0, 0, 1, colour)
    faces = [(i + r * count, (i + 1) % count + r * count, (i + 1) % count + (r + 1) * count, i + (r + 1) * count) for r in (0, 2, 4) for i in range(count)]
    # Its face has corners of its own where the light on it changes.
    grid = np.stack(np.meshgrid(np.arange(p[:, 0].min(), p[:, 0].max(), .06), np.arange(p[:, 1].min(), p[:, 1].max(), .06)), axis=-1).reshape(-1, 2)
    grid = grid[(shelter(grid) < .95) & (np.min(np.linalg.norm(grid[:, None] - inner[None], axis=2), axis=1) > .03)]
    points, _, triangles, cut, _, _ = delaunay_2d_cdt([*map(tuple, inner), *map(tuple, grid)], [], [tuple(range(count))], 1, 1e-6)
    index = {}
    for i, was in enumerate(cut):
        rim = [k for k in was if k < count]
        index[i] = 5 * count + rim[0] if rim else len(places)
        if not rim:
            q = np.array(points[i])
            places.append((q[0], top + (q - middle) @ slope, q[1]))
            normals.append((-slope[0], 1, -slope[1]))
            colours.append(colour * shelter(q[None])[0])
            maps.append(tuple((turn @ q + shift) / SPAN))
    sheet.add(places, normals, colours, maps, [*faces, *(tuple(index[i] for i in triangle) for triangle in triangles)])
    mossy = grown[:, 0] * ramp(noise(at, 2.3, 78), .3, .5)
    for i in np.flatnonzero(mossy > .3):
        if rng.random() < .85 * mossy[i]:
            place = p[i] + inward[i] * rng.gauss(-.006, .012)
            clump(moss, place, along[i], rng.uniform(.08, .24), BED + .04, rng, shelter(np.array([place]))[0])


def pave(sheet, moss, outline, rng, shelter, damp, cracked=.55, whole=None):
    """One paving slab in its `outline`, a hair out of level and now and then cracked across: part of a `whole` one where that is given."""
    more = split(outline, rng, .02) if rng.random() < cracked and area(outline) > .5 else None
    level, stone = rng.uniform(-.018, .003), cast(outline, rng)
    for part in more or [outline]:
        flag(sheet, moss, part, rng, level, shelter, damp, stone, whole or outline)


def broken_slab(sheet, moss, at, size, rng):
    """A piece of paving about `size` m across that has come to lie on the rest at `at` (x, z turned)."""
    count, turn, thin = rng.choice((4, 5, 5, 6)), rng.uniform(0, math.tau), rng.uniform(.55, .95)
    ring = []
    for i in range(count):
        a, out = math.tau * (i + rng.uniform(-.36, .36)) / count, size / 2 * rng.uniform(.8, 1.35)
        x, z = out * math.cos(a), thin * out * math.sin(a)
        ring.append((at[0] + x * math.cos(turn) - z * math.sin(turn), at[1] + x * math.sin(turn) + z * math.cos(turn)))
    middle, _, *cut = cast(ring, rng)
    stone = (middle, np.array([rng.uniform(-.13, .13), rng.uniform(-.13, .13)]), *cut)
    flag(sheet, moss, ring, rng, rng.uniform(.04, .1), lambda p: np.ones(len(p)), lambda p: np.full(len(p), -1), stone, ring)


def lay_floor(sheet, moss, x0, x1, z0, z1, rng, shelter, damp, *, rows=(.95, 1.35), long=(1.0, 1.75)):
    """Paving in rows of large slabs over a rectangle: some cracked across, some broken in two, none more than a hair out of level."""
    gap = GAP
    z = z0
    while z < z1 - .01:
        end = z + rng.uniform(*rows)
        end = z1 if z1 - end < rows[0] * .75 else end
        x = x0 - rng.uniform(0, long[0] * .6)
        while x < x1 - .01:
            stop = x + rng.uniform(*long)
            stop = x1 if x1 - stop < long[0] * .5 else stop
            a, b = max(x, x0) + gap, min(stop, x1) - gap
            x = stop
            if b - a < .12:
                continue
            whole = [(a, z + gap), (b, z + gap), (b, end - gap), (a, end - gap)]
            halves = split(whole, rng, .03) if area(whole) > .6 and rng.random() < .28 else None
            for one in halves or [whole]:
                pave(sheet, moss, one, rng, shelter, damp, whole=whole)
        z = end

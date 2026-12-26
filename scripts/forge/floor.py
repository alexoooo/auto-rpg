"""
The ring's floor: dark slabs cut to the rings and rays of inlaid metal, cracked across, and the metal itself. All of it lies
within a centimetre of the ground a body stands on (`src/game/arena/solids.ts`), and nothing in it stops one.

Unlike the walls it is lit in the game, so that the fires' streaks move with the eye: each corner carries a colour, a
normal and its place on the stone's map, m, turned and shifted from slab to slab.
"""
import math
import bpy
import numpy as np
from stone import noise, ramp

# The rings of metal, m from the centre, how wide each is, and into how many the floor is cut by rays outside it.
RINGS = [(1.25, .08, 8), (3.4, .12, 16), (6.4, .13, 24), (9.5, .19, 24), (12.62, .2, 48)]
EDGE = 13.12
RAY = .085
# The open joint between the stone and a ring's metal.
GROOVE = .011
CORNERS = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
# The largest slab left whole, m2.
SLAB = 1.05


class Sheet:
    """Faces that share no corners: each corner's place, normal, colour and map place."""

    def __init__(self, name):
        self.name = name
        self.places, self.normals, self.colours, self.maps, self.faces = [], [], [], [], []

    def add(self, places, normals, colours, maps, faces):
        base = len(self.places)
        self.places += list(places)
        self.normals += list(normals)
        self.colours += list(colours)
        self.maps += list(maps)
        self.faces += [tuple(base + i for i in face) for face in faces]

    def build(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([(x, z, y) for x, y, z in self.places], [], self.faces)
        # Every face looks up.
        flip = [p.index for p in mesh.polygons if p.normal.z < 0]
        for i in flip:
            mesh.polygons[i].flip()
        corner = np.empty(len(mesh.loops), dtype=np.int64)
        mesh.loops.foreach_get('vertex_index', corner)
        mesh.uv_layers.new(name='map').data.foreach_set('uv', np.array(self.maps, dtype=np.float32)[corner].ravel())
        colour = mesh.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
        c = np.ones((len(self.places), 4), dtype=np.float32)
        c[:, :3] = np.clip(self.colours, 0, 1)
        colour.data.foreach_set('color', c[corner].ravel())
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        n = np.array(self.normals, dtype=np.float64)
        n = np.round(n / np.linalg.norm(n, axis=1, keepdims=True) * 64) / 64
        mesh.normals_split_custom_set([(x, z, y) for x, y, z in n[corner]])
        o = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(o)
        return o


def area(ring):
    x, z = np.array(ring).T
    return abs(np.dot(x, np.roll(z, -1)) - np.dot(z, np.roll(x, -1))) / 2


def densify(ring, step):
    out = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        n = max(1, int(math.dist(a, b) / step))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    return out


def split(ring, rng, gap):
    """A slab broken in two along a jagged line, `gap` left between; None where the line does not cross it cleanly."""
    ring = densify(ring, .16)
    p = np.array(ring)
    c = p.mean(axis=0) + np.array([rng.uniform(-.18, .18), rng.uniform(-.18, .18)])
    # Across its longer way, more or less.
    spread = np.linalg.svd(p - p.mean(axis=0))[2][1]
    turn = math.atan2(spread[1], spread[0]) + rng.uniform(-.2, .2)
    t, n = np.array([math.cos(turn), math.sin(turn)]), np.array([-math.sin(turn), math.cos(turn)])
    seed = rng.randrange(1, 9999)

    def jag(tau):
        q = np.stack([np.asarray(tau), np.zeros(len(tau)), np.zeros(len(tau))], axis=1)
        return .13 * (noise(q, 1.7, seed) - .5) + .06 * (noise(q, 6, seed + 1) - .5) + .045 * (noise(q, 21, seed + 2) - .5) + .025 * (noise(q, 48, seed + 3) - .5)
    tau = (p - c) @ t
    off = (p - c) @ n - jag(tau)
    above = off > 0
    turns = [i for i in range(len(p)) if above[i] != above[i - 1]]
    if len(turns) != 2:
        return None
    first, second = turns

    def crossing(i):
        """Where the break meets the slab's edge, between its corner `i` and the one before."""
        return p[i - 1] + (p[i] - p[i - 1]) * off[i - 1] / (off[i - 1] - off[i])
    halves = []
    for start, end in [(first, second), (second, first + len(p))]:
        side = [ring[i % len(p)] for i in range(start, end)]
        up = 1 if above[start] else -1
        ends = [crossing(end % len(p)), crossing(start)]
        t0, t1 = [float((q - c) @ t) for q in ends]
        count = max(3, int(abs(t1 - t0) / .055))
        line = np.linspace(t0, t1, count + 1)[1:-1]
        # It opens and all but closes as it runs.
        wide = gap * (.2 + 1.6 * noise(np.stack([line, line * 0, line * 0], axis=1), 4, seed + 4))
        points = c + line[:, None] * t + (jag(line) + up * wide / 2)[:, None] * n
        halves.append(side + [tuple(q) for q in [ends[0], *points, ends[1]]])
    if min(area(h) for h in halves) < .12:
        return None
    return halves


def shelter(p):
    """How much of the room's light reaches the floor at `p`: less by a brazier's foot and along the wall."""
    out = np.hypot(p[:, 0], p[:, 1])
    feet = np.array([(12.3 * math.sin(k * math.pi / 4), 12.3 * math.cos(k * math.pi / 4)) for k in range(8)])
    near = np.min(np.linalg.norm(p[:, None] - feet[None], axis=2), axis=1)
    return (1 - .35 * ramp(1.0 - near, 0, .5)) * (1 - .6 * ramp(out, 12.5, 13.05))


def damp(p):
    """How far moss has the better of dirt in the joints at `p`: more of it toward the wall."""
    return ramp(np.hypot(p[:, 0], p[:, 1]), 6, 13)


def slab(sheet, moss_sheet, ring, rng, top, *, shelter=shelter, damp=damp, broken=1.0, joint=.012, rim_light=.6):
    """One stone: a chipped rim that falls away to a `joint` m deep, and a flat face a hair out of level. `broken` is how much its rim is
    chipped and leans, as a share of the Arena's, and `rim_light` how light it is beside the face."""
    ring = densify(ring, .115)
    p = np.array(ring)
    centre = p.mean(axis=0)
    ahead, behind = np.roll(p, -1, axis=0) - p, p - np.roll(p, 1, axis=0)
    along = ahead / np.maximum(np.linalg.norm(ahead, axis=1, keepdims=True), 1e-9) + behind / np.maximum(np.linalg.norm(behind, axis=1, keepdims=True), 1e-9)
    along /= np.maximum(np.linalg.norm(along, axis=1, keepdims=True), 1e-9)
    inward = np.stack([-along[:, 1], along[:, 0]], axis=1)
    if np.sum((centre - p) * inward) < 0:
        inward = -inward
    seed = rng.randrange(1, 9999)
    at = np.stack([p[:, 0], np.zeros(len(p)), p[:, 1]], axis=1)
    chip = broken * (.003 + .014 * ramp(noise(at, 5, seed), .5, .9) + .02 * ramp(noise(at, 13, seed + 1), .52, .8))
    # A slab's half width, more or less: what is drawn in from two sides must not meet, or a small slab folds over itself.
    half = area(ring) / np.linalg.norm(ahead, axis=1).sum()
    chip = np.minimum(chip, .25 * half)
    rim = p + inward * chip[:, None]
    face = p + inward * (chip + min(.01, .1 * half))[:, None]
    # How far in from the joints moss and dirt reach.
    middle = p + inward * np.minimum(chip + .01 + min(.11, .5 * half) * (.5 + noise(at, 6, seed + 2)), .6 * half)[:, None]
    for line in (rim, face, middle):
        # Toward a sharp corner the two sides' insets cross: what has turned back is drawn together.
        for _ in range(12):
            back = np.flatnonzero(np.sum((np.roll(line, -1, axis=0) - line) * ahead, axis=1) < 0)
            if not len(back):
                break
            for i in back:
                j = (i + 1) % len(p)
                line[i] = line[j] = (line[i] + line[j]) / 2
    tilt = np.array([rng.gauss(0, .011), 1, rng.gauss(0, .011)])
    # Full strength is kept for the chips along an edge.
    shade = rng.uniform(.45, .7)
    warm = rng.uniform(-.035, .035)
    colour = np.array([shade * (1 + warm), shade, shade * (1 - warm)])
    a = rng.uniform(0, math.tau)
    turn = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
    shift = np.array([rng.uniform(0, 7), rng.uniform(0, 7)])
    # Moss and dirt gather in the joints.
    grown = ramp(noise(at, .8, 77) + .35 * damp(p), .34, .68)[:, None]
    moss = np.array([.5, .62, .16])
    dirt = np.array([.42, .37, .31])
    struck = 1 + .75 * ramp(noise(at, 23, seed + 4), .6, .72)[:, None]
    count = len(p)
    places, normals, colours, maps = [], [], [], []
    for points, y, lean, paint in [
        # A rim that leaned far over would throw the light back in a broken white line.
        (p, top - joint, .22 * broken, dirt * shade * .6 * (1 - grown) + moss * .55 * grown),
        (rim, top - joint / 4, .12 * broken, colour * rim_light * (1 - .6 * grown) + moss * .28 * grown),
        (face, top, 0, colour * .85 * struck),
        (middle, top, 0, np.broadcast_to(colour, (count, 3))),
    ]:
        for q, inn, c in zip(points, inward, np.broadcast_to(paint, (count, 3)) * shelter(points)[:, None]):
            places.append((q[0], y, q[1]))
            normals.append((tilt[0] - inn[0] * lean, 1, tilt[2] - inn[1] * lean))
            colours.append(c)
            maps.append(tuple(turn @ q + shift))
    faces = [(i + r * count, (i + 1) % count + r * count, (i + 1) % count + (r + 1) * count, i + (r + 1) * count)
             for r in range(3) for i in range(count)]
    faces.append(tuple(range(3 * count, 4 * count)))
    sheet.add(places, normals, colours, maps, faces)
    thick = grown[:, 0] * ramp(noise(at, 2.3, 78), .42, .62)
    for i in np.flatnonzero(thick > .3):
        if rng.random() < .5 * thick[i]:
            place = p[i] + inward[i] * abs(rng.gauss(0, .025))
            clump(moss_sheet, place, along[i], rng.uniform(.12, .36), top, rng, shelter(np.array([place]))[0])


def clump(sheet, at, way, size, top, rng, lit):
    """A streak of moss, `size` m long, grown along a joint that runs `way` and over the stone beside it."""
    long, light = rng.uniform(.16, .36), rng.uniform(.5, 1) * lit
    c, s = np.asarray(way) * size / 2
    flip, over = rng.choice((-1, 1)), rng.choice((-1, 1))
    sheet.add([(at[0] + x * c - z * long * s, top + .0025, at[1] + x * s + z * long * c) for x, z in CORNERS], [(0, 1, 0)] * 4,
              [(light, light, light)] * 4, [(flip * x / 2 + .5, over * z / 2 + .5) for x, z in CORNERS], [(0, 1, 2, 3)])


def arc(radius, a0, a1):
    n = max(1, int(abs(a1 - a0) * max(radius / .22, 13)))
    return [(radius * math.sin(a0 + (a1 - a0) * k / n), radius * math.cos(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]


def paving(rng):
    sheet, moss_sheet = Sheet('paving'), Sheet('moss')
    bounds = [(0, 0, 8)] + RINGS + [(EDGE, 0, 0)]
    for (r0, w0, count), (r1, w1, _) in zip(bounds, bounds[1:]):
        inner, outer = r0 + w0 / 2 + GROOVE, r1 - w1 / 2 - GROOVE
        for k in range(count):
            a0, a1 = k * math.tau / count, (k + 1) * math.tau / count
            side = RAY / 2 + GROOVE / 2
            start = max(inner, side / math.sin(math.pi / count) if inner < .2 else inner)
            ring = arc(outer, a0 + side / outer, a1 - side / outer)
            ring += arc(start, a1 - side / start, a0 + side / start) if start * (a1 - a0) - 2 * side > .02 else \
                [(start * math.sin((a0 + a1) / 2), start * math.cos((a0 + a1) / 2))]
            slabs, cut = [ring], []
            while slabs:
                one = slabs.pop()
                if area(one) < SLAB * rng.uniform(.7, 1.5):
                    cut.append(one)
                    continue
                halves = None
                for _ in range(12):
                    # Most breaks are joints that moss has grown in, some are cracks.
                    halves = split(one, rng, .017 if rng.random() < .75 else .012)
                    if halves:
                        break
                if halves:
                    slabs += halves
                else:
                    cut.append(one)
            for one in cut:
                # Now and then a crack with no gap to speak of runs on through a slab.
                more = split(one, rng, .008) if rng.random() < .22 and area(one) > .5 else None
                level = rng.uniform(-.004, .0015)
                for part in more or [one]:
                    slab(sheet, moss_sheet, part, rng, level)
    return sheet, moss_sheet


def strip(sheet, left, right, crown, base, colour, rng, scale=1.0, plain=False):
    """Metal let into a groove: a bar between two lines, dark where it meets the stone, its rims rubbed bright; a `plain`
    one is lit alike all over."""
    left, right = np.array(left), np.array(right)
    middle = (left + right) / 2
    count = len(left)
    across = right - left
    across /= np.maximum(np.linalg.norm(across, axis=1, keepdims=True), 1e-9)
    at = np.stack([middle[:, 0], np.zeros(count), middle[:, 1]], axis=1)
    worn = .75 + .5 * noise(at, 1.1, 31)
    places, normals, colours, maps = [], [], [], []
    # Across it: its place, height, lean and light. Its rims are wide enough to be seen as lines from across the ring.
    high = base + crown
    # What is drawn a pixel or two wide has no lines along it, which would break into steps.
    profile = [(-1, base, 0, .7), (-.9, high, 0, .8), (.9, high, 0, .8), (1, base, 0, .7)] if plain else [
               (-1, base, -.2, .4), (-.94, high, -.3, .9), (-.72, high, -.15, .86), (-.6, high, -.1, .42),
               (.6, high, .1, .42), (.72, high, .15, .86), (.94, high, .3, .9), (1, base, .2, .4)]
    for across_it, y, lean, light in profile:
        side, share = math.copysign(1, across_it), abs(across_it)
        edge = left if side < 0 else right
        for k in range(count):
            q = middle[k] + (edge[k] - middle[k]) * share
            rough = 1 + .35 * (noise([(q[0], side, q[1])], 14, 33)[0] - .5)
            places.append((q[0], y, q[1]))
            normals.append((across[k][0] * lean, 1, across[k][1] * lean))
            colours.append(np.array(colour) * worn[k] * rough * light)
            maps.append((q[0] * scale, q[1] * scale))
    sheet.add(places, normals, colours, maps, [(r * count + k, r * count + k + 1, (r + 1) * count + k + 1, (r + 1) * count + k)
                                              for r in range(len(profile) - 1) for k in range(count - 1)])


def inlay(rng):
    """The metal: brass rings and a compass star, and dark bronze rays between the slabs."""
    brass, bronze = Sheet('brass'), Sheet('bronze')
    for radius, width, _ in RINGS:
        # It was laid in bars, and shows a joint between two.
        bars = round(math.tau * radius / 1.4)
        for bar in range(bars):
            turns = np.linspace(bar * math.tau / bars + .003 / radius, (bar + 1) * math.tau / bars - .003 / radius, max(8, 1 + 96 // bars))

            def edge(sign):
                return [((radius + sign * width / 2) * math.sin(a), (radius + sign * width / 2) * math.cos(a)) for a in turns]
            strip(brass, edge(-1), edge(1), .006, -.0015, (.62, .59, .53) if radius > 8 else (1, .95, .85), rng, plain=radius > 8)
    bounds = [(0, 0, 8)] + RINGS + [(EDGE, 0, 0)]
    for (r0, w0, count), (r1, w1, _) in zip(bounds, bounds[1:]):
        r0, r1 = r0 + w0 / 2, r1 - w1 / 2
        n = max(2, int((r1 - r0) / .22))
        for k in range(count):
            a = k * math.tau / count
            out, side = np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])
            line = [out * (r0 + (r1 - r0) * i / n) for i in range(n + 1)]
            strip(bronze, [q - side * RAY / 2 for q in line], [q + side * RAY / 2 for q in line], .003, -.005, (.9, .85, .8), rng)
    for i in range(8):
        # A dart: two long facets that meet at a ridge, notched at its foot.
        a = i * math.pi / 4
        long, wide, notch = (4.7, .2, 1.05) if i % 2 == 0 else (2.6, .15, .95)
        out, side = np.array([math.sin(a), math.cos(a)]), np.array([math.cos(a), -math.sin(a)])
        foot = .62
        for sign in (-1, 1):
            n = 28
            ridge = [out * (notch + (long - notch) * k / n) for k in range(n + 1)]
            rim = [out * (foot + (long - foot) * k / n) + side * sign * wide * (1 - k / n) for k in range(n + 1)]
            places, normals, colours, maps = [], [], [], []
            # From the seam along its middle over a dull facet to a rubbed edge, and down that into the setting.
            for share, y, lean, dim in [(0, .0065, .1, .3), (.06, .0085, .1, .6), (.8, .0065, .1, .44), (.88, .006, .3, 1), (1, .001, .6, .24)]:
                for a_ridge, a_rim in zip(ridge, rim):
                    q = a_ridge + (a_rim - a_ridge) * share
                    worn = .6 + .6 * noise([(q[0], 0, q[1])], 3.1, 41)[0]
                    rough = .75 + .5 * noise([(q[0], sign, q[1])], 17, 42)[0]
                    places.append((q[0], y, q[1]))
                    normals.append((side[0] * sign * lean, 1, side[1] * sign * lean))
                    colours.append(np.array((1, .95, .85)) * worn * rough * dim)
                    maps.append((q[0], q[1]))
            brass.add(places, normals, colours, maps, [(r * (n + 1) + k, r * (n + 1) + k + 1, (r + 1) * (n + 1) + k + 1, (r + 1) * (n + 1) + k)
                                                       for r in range(4) for k in range(n)])
            # Its dark setting, a finger wider.
            set_rim = [out * (foot - .03 + (long + .07 - foot) * k / n) + side * sign * (wide + .022) * (1 - k / n) for k in range(n + 1)]
            bronze.add([(q[0], .0008, q[1]) for q in ridge] + [(q[0], .0008, q[1]) for q in set_rim], [(0, 1, 0)] * (2 * n + 2),
                       [(.25, .22, .2)] * (2 * n + 2), [(q[0], q[1]) for q in ridge + set_rim], [(k, k + 1, n + 2 + k, n + 1 + k) for k in range(n)])
    return brass, bronze


def floor(rng):
    return [sheet.build() for sheet in (*paving(rng), *inlay(rng))]

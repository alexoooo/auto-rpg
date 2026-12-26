"""Worked stone as geometry: blocks with worn, chipped edges, laid in flat panels round the ring.

A panel's frame is (s, y, d): metres along the wall, up, and outward from the ring's centre. Everything is
gathered in a `Piece`, plain arrays, and becomes one Blender mesh. Babylon (x,y,z) is Blender (x,z,y).
"""
import math
import bpy
import numpy as np


def noise(p, cells, seed):
    """Smooth value noise from 0 to 1 at points `p` (n,3), `cells` to a metre."""
    q = np.asarray(p, dtype=np.float64) * cells + seed * 17.31
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    total = np.zeros(len(q))
    for corner in range(8):
        o = np.array([corner & 1, corner >> 1 & 1, corner >> 2 & 1])
        c = i + o
        h = (c[:, 0] * 374761393 + c[:, 1] * 668265263 + c[:, 2] * 2147483647 + seed * 1274126177) & 0xffffffff
        h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
        value = ((h ^ (h >> 16)) & 0xffffff) / 0xffffff
        total += value * np.prod(np.where(o, f, 1 - f), axis=1)
    return total


def ramp(x, low, high):
    t = np.clip((x - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


class Piece:
    """
    A mesh in the making: its vertices, its faces, to each vertex a shade and how worn an edge it is, and to each face's
    corners their place on its stone unfolded flat, m: each `add` is one patch of the baked map (`bake.py`).
    """

    def __init__(self, name):
        self.name = name
        self.verts, self.faces, self.shades, self.wears, self.mats = [], [], [], [], []
        self.flat, self.patches = [], []
        self.count = 0

    def add(self, verts, faces, shade, wear, mat, flat):
        """`flat` is each vertex's (u, v), or each face's corners' where a vertex has more than one place."""
        faces = list(faces)
        if len(flat) == len(verts) and not isinstance(flat[0][0], (tuple, list)):
            flat = [[tuple(flat[i]) for i in face] for face in faces]
        self.flat += flat
        self.patches += [len(self.verts)] * len(faces)
        self.verts.append(np.asarray(verts, dtype=np.float64))
        self.faces += [tuple(int(i) + self.count for i in face) for face in faces]
        self.mats += [mat] * len(faces)
        self.shades.append(np.broadcast_to(np.asarray(shade, dtype=np.float64), (len(verts),)).copy())
        self.wears.append(np.broadcast_to(np.asarray(wear, dtype=np.float64), (len(verts),)).copy())
        self.count += len(verts)

    def merge(self, other):
        """Takes in all that `other` holds."""
        self.verts += other.verts
        self.faces += [tuple(i + self.count for i in face) for face in other.faces]
        self.shades, self.wears, self.mats = self.shades + other.shades, self.wears + other.wears, self.mats + other.mats
        self.flat, self.patches = self.flat + other.flat, self.patches + [self.count + patch for patch in other.patches]
        self.count += other.count

    def build(self, materials):
        mesh = bpy.data.meshes.new(self.name)
        v = np.concatenate(self.verts)
        # The swap of axes mirrors the mesh, so each face is wound the other way.
        mesh.from_pydata([(x, z, y) for x, y, z in v], [], [face[::-1] for face in self.faces])
        used = sorted(set(self.mats))
        for name in used:
            mesh.materials.append(materials[name])
        mesh.polygons.foreach_set('material_index', [used.index(m) for m in self.mats])
        made = mesh.uv_layers.new(name='flat')
        made.data.foreach_set('uv', [x for face in self.flat for corner in face[::-1] for x in corner])
        patch = mesh.attributes.new('patch', 'INT', 'FACE')
        patch.data.foreach_set('value', self.patches)
        for name, values in [('shade', self.shades), ('wear', self.wears)]:
            layer = mesh.attributes.new(name, 'FLOAT', 'POINT')
            layer.data.foreach_set('value', np.concatenate(values).astype(np.float32))
        mesh.polygons.foreach_set('use_smooth', [True] * len(self.faces))
        mesh.set_sharp_from_angle(angle=math.radians(38))
        mesh.update()
        o = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(o)
        return o


class Panel:
    """
    A flat panel of the ring at `turn` degrees, its face at `radius` from the centre. One of `step` degrees to a panel folds
    where the next begins: what is laid past its end lies on the next one's face.
    """

    def __init__(self, turn, radius, step=None):
        self.turn, self.step = turn, step
        a = math.radians(turn)
        self.out = np.array([math.sin(a), 0, math.cos(a)])
        self.along = np.array([math.cos(a), 0, -math.sin(a)])
        self.radius = radius

    def world(self, p):
        p = np.asarray(p, dtype=np.float64)
        if self.step:
            end = (self.radius + p[:, 2]) * math.tan(math.radians(self.step / 2))
            placed = self.flat(p)
            for side in (-1, 1):
                past = side * p[:, 0] > end
                on = p[past]
                on[:, 0] -= side * 2 * end[past]
                placed[past] = Panel(self.turn + side * self.step, self.radius).flat(on)
            return placed
        return self.flat(p)

    def flat(self, p):
        return self.along * p[:, :1] + np.array([0, 1, 0]) * p[:, 1:2] + self.out * (self.radius + p[:, 2:3])


def box_grid(size, step, rim=None):
    """The surface of a box of `size` about the origin, its faces cut into squares of about `step`; quads wind outward.
    With a `rim`, a cut runs that far in from every edge, m, so that a bevel is no wider than it is worn."""
    lines = []
    for s in size:
        inset = min(rim, s * .3) if rim else 0
        inner = np.linspace(inset - s / 2, s / 2 - inset, max(1, int(round((s - 2 * inset) / step))) + 1)
        lines.append(np.concatenate([[-s / 2], inner, [s / 2]]) if rim else inner)
    counts = [len(line) - 1 for line in lines]
    points, quads = [], []
    index = {}

    def vertex(ijk):
        if ijk not in index:
            index[ijk] = len(points)
            points.append([lines[a][ijk[a]] for a in range(3)])
        return index[ijk]

    for axis in range(3):
        b, c = (axis + 1) % 3, (axis + 2) % 3
        for side in (0, 1):
            for i in range(counts[b]):
                for j in range(counts[c]):
                    ring = []
                    for u, w in [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]:
                        ijk = [0, 0, 0]
                        ijk[axis], ijk[b], ijk[c] = side * counts[axis], u, w
                        ring.append(vertex(tuple(ijk)))
                    quads.append((axis, side, ring if side else ring[::-1]))
    return np.array(points), quads


def unfold(at, size, axis, side):
    """Where a point of a box's face falls with the box unfolded about its front: the sides hang off the front's edges."""
    s, y, d = at
    w, h, deep = size[0] / 2, size[1] / 2, d + size[2] / 2
    if axis == 2:
        return (s, y) if side == 0 else (2 * w + size[2] + s, y)
    if axis == 0:
        return (w + deep, y) if side else (-w - deep, y)
    return (s, h + deep) if side else (s, -h - deep)


def worn(p, size, rng, edge, chip, rough, cuts):
    """
    The points of a box's surface worn: its edges rounded by `edge` and, where the noise says, by up to `chip` more;
    `cuts` flat breaks struck off its rim; its faces rough by `rough`. It is only ever cut into, never built out.
    """
    half = np.asarray(size) / 2
    seed = rng.randrange(1, 9999)
    spot = p + np.array([rng.uniform(0, 50) for _ in range(3)])
    r = edge + chip * ramp(noise(spot, 7, seed), .52, .85) + chip * .5 * ramp(noise(spot, 19, seed + 1), .55, .9)
    r = np.minimum(r, min(size) * .45)[:, None]
    q = np.clip(p, -(half - r), half - r)
    way = p - q
    length = np.linalg.norm(way, axis=1, keepdims=True)
    normal = way / np.maximum(length, 1e-9)
    out = q + normal * np.minimum(length, r)
    wear = np.clip((length - r)[:, 0] / np.maximum(r[:, 0], 1e-6) * 2.4, 0, 1)
    for _ in range(cuts):
        # A break: a plane that takes a corner or a stretch of rim off the front of the block.
        way = np.array([rng.choice([-1, 1]) * rng.uniform(.2, 1), rng.choice([-1, 1]) * rng.uniform(.2, 1), -rng.uniform(.5, 1.2)])
        way /= np.linalg.norm(way)
        limit = float(np.abs(way * half).sum()) - rng.uniform(.012, .055)
        over = np.maximum(0, out @ way - limit)
        out = out - way * over[:, None]
        wear = np.maximum(wear, np.where(over > .004, .75, 0))
    dent = rough * (.65 * noise(spot, 9, seed + 2) + .35 * noise(spot, 27, seed + 3))
    return out - normal * dent[:, None], wear


def block(piece, panel, low, high, rng, *, step=.07, edge=.012, chip=.03, rough=.014, cuts=1, mat='stone', shade=(.62, 1),
          keep='flrtb', deep=None, ledge=None, hole=None, fall=0.0, rim=None):
    """
    A stone from corner `low` to `high` in the panel's frame. `keep` names the faces kept: front, left, right, top, bottom.
    What is deeper than `deep` behind its front, or on its top and bottom deeper than `ledge`, is buried and dropped;
    `hole` (s, y, radius) leaves out what falls in a circle. Its top falls `fall` m toward its front, as a coping's sheds rain.
    How light the stone is falls somewhere in `shade`.
    """
    low, high = np.asarray(low, float), np.asarray(high, float)
    size = high - low
    points, quads = box_grid(size, step, rim)
    faces = {(2, 0): 'f', (0, 0): 'l', (0, 1): 'r', (1, 1): 't', (1, 0): 'b', (2, 1): 'k'}
    front = -size[2] / 2
    kept, flat = [], []
    centre = (low + high) / 2
    for axis, side, ring in quads:
        if faces[(axis, side)] not in keep:
            continue
        at = points[ring]
        most = ledge if axis == 1 and ledge is not None else deep
        if most is not None and axis != 2 and at[:, 2].min() > front + most:
            continue
        if hole is not None:
            away = np.hypot(at[:, 0] + centre[0] - hole[0], at[:, 1] + centre[1] - hole[1])
            if away.max() < hole[2]:
                continue
        kept.append(ring)
        flat.append([unfold(points[i], size, axis, side) for i in ring])
    if not kept:
        return
    out, wear = worn(points, size, rng, edge, chip, rough, cuts)
    out[:, 1] -= fall * ramp(out[:, 1] / size[1], -.1, .5) * (1 - ramp(out[:, 2] - front, 0, .36))
    used = sorted({i for ring in kept for i in ring})
    place = {i: k for k, i in enumerate(used)}
    piece.add(panel.world(out[used] + centre), [tuple(place[i] for i in ring) for ring in kept],
              rng.uniform(*shade), wear[used], mat, flat)


def lengths(total, low, high, rng, first=None):
    """Lengths from `low` to `high` that fill `total`."""
    count = max(1, round(total / ((low + high) / 2)))
    cuts = [rng.uniform(low, high) for _ in range(count)]
    if first is not None:
        cuts[0] = first
    scale = total / sum(cuts)
    return [c * scale for c in cuts]


def course(piece, panel, s0, s1, y0, y1, d0, d1, rng, *, long=(.5, .85), joint=.006, push=.02, below=(), **how):
    """A course of stones from `s0` to `s1`, their faces a little in or out of line by `push`; none of its joints, which it returns, stands over one of the course `below`."""
    for _ in range(60):
        cuts = lengths(s1 - s0, *long, rng)
        joints = [s0 + sum(cuts[:i]) for i in range(1, len(cuts))]
        if all(abs(a - b) > .13 for a in joints for b in below):
            break
    s = s0
    for length in cuts:
        out = rng.uniform(0, push)
        block(piece, panel, (s + joint / 2, y0 + joint / 2, d0 + out), (s + length - joint / 2, y1 - joint / 2, d1), rng, **how)
        s += length
    return joints


def wedge(piece, panel, centre, inner, outer, a0, a1, d0, d1, rng, *, step=.07, joint=.006, **how):
    """An arch's wedge stone about `centre` (s, y), between two angles from the level: a worn block bent to the ring."""
    mid = (inner + outer) / 2
    size = np.array([(a1 - a0) * mid - joint, outer - inner, d1 - d0])
    points, quads = box_grid(size, step, how.get('rim'))
    out, wear = worn(points, size, rng, how.get('edge', .014), how.get('chip', .03), how.get('rough', .012), how.get('cuts', 1))
    angle = (a0 + a1) / 2 - out[:, 0] / mid
    r = mid + out[:, 1]
    bent = np.stack([centre[0] + np.cos(angle) * r, centre[1] + np.sin(angle) * r, out[:, 2] + (d0 + d1) / 2], axis=1)
    kept = [(axis, side, ring) for axis, side, ring in quads if (axis, side) != (2, 1)]
    # What stands behind the wall over the arch is buried, but for the arch's own underside.
    kept = [(axis, side, ring) for axis, side, ring in kept if axis == 2 or (axis, side) == (1, 0) or points[ring][:, 2].min() < .12 - size[2] / 2]
    flat = [[unfold(points[i], size, axis, side) for i in ring] for axis, side, ring in kept]
    piece.add(panel.world(bent), [ring for _, _, ring in kept], rng.uniform(.68, 1), wear, how.get('mat', 'stone'), flat)


def lathe(piece, centre, profile, sides, turn, rng, *, step=.05, chip=.02, rough=.01, mat='stone', shade=.85, round_edge=.12, knocks=0, joints=(), fine=12, bevel=0):
    """A turned stone of `sides` flat sides about the upright at `centre` (x, z): `profile` is (radius to a corner, y) from the foot up.

    `knocks` is how deep the pieces are that are gone from its corners and ledges, m, `fine` into how many each side is cut, and
    `bevel` how wide the face is that is cut along each corner, as a share of the radius; a ledge's own is a short piece of the profile."""
    rows, ledges, bevelled = [], {}, []
    for i, ((r0, y0), (r1, y1)) in enumerate(zip(profile, profile[1:])):
        n = max(1, int(round(math.hypot(r1 - r0, y1 - y0) / step)))
        # Where the profile turns outward it has an edge that hands and iron have rubbed, the more the sharper it turns.
        before = profile[i - 1] if i else (r0, y0 - 1)
        turned = (r0 - before[0]) * (y1 - y0) - (y0 - before[1]) * (r1 - r0)
        ledges[len(rows)] = ramp(turned / math.hypot(r0 - before[0], y0 - before[1]) / math.hypot(r1 - r0, y1 - y0), .3, .8)
        sloped = min(abs(r1 - r0), abs(y1 - y0)) > .4 * max(abs(r1 - r0), abs(y1 - y0))
        if bevel and r1 < r0 and sloped and math.hypot(r1 - r0, y1 - y0) < .06:
            bevelled += range(len(rows), len(rows) + n + 1)
        rows += [(r0 + (r1 - r0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n)]
    rows.append(profile[-1])
    half = math.pi / sides
    across = [-half + 2 * half * k / fine for k in range(fine)]
    if bevel:
        # How far from a corner its bevel begins along a side, and how far round from the side's middle that is.
        cut = bevel / 2 / math.cos(half)
        begins = math.atan2(math.sin(half) - cut, math.cos(half))
        between = (begins + half) / 2
        across = [-half, -between, *np.linspace(-begins, begins, fine - 2), between]
    around = len(across) * sides
    verts, wear, corner = [], [], []
    seed = rng.randrange(1, 9999)
    for r, y in rows:
        for k in range(around):
            local = across[k % len(across)]
            a = turn + (k // len(across)) * 2 * half + local + half
            flat = r * math.cos(half) / math.cos(local)
            if bevel:
                flat = min(flat, r * (1 - cut * math.sin(half)) / math.cos(half - abs(local)))
            verts.append((centre[0] + math.sin(a) * flat, y, centre[1] + math.cos(a) * flat))
            wear.append(.6 if bevel and abs(local) >= begins - 1e-6 else .15 * ramp(abs(local) / (math.pi / sides), 1 - round_edge * 2, 1))
            corner.append(ramp(abs(local) / (math.pi / sides), .72, 1))
    verts, wear, corner = np.array(verts), np.array(wear, dtype=float), np.array(corner, dtype=float)
    for row, rubbed in ledges.items():
        at = slice(row * around, (row + 1) * around)
        wear[at], corner[at] = np.maximum(wear[at], 0 if bevel else rubbed), np.maximum(corner[at], rubbed)
    # A ledge is rubbed more than an upright corner.
    for row in bevelled:
        wear[row * around:(row + 1) * around] = 1
    # No edge is rubbed all along.
    wear *= ramp(noise(verts, 7, seed + 3), .3, .52)
    away = verts - np.array([centre[0], 0, centre[1]])
    away[:, 1] = 0
    away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-9)
    # A chip takes an edge and the faces by it alike: one row cut deeper than its neighbours would fold into a slit.
    bite = rough * noise(verts, 11, seed) + .75 * chip * ramp(noise(verts, 6, seed + 1), .52, .72)
    # Pieces are knocked off its corners and its ledges.
    bite = bite + knocks * corner * ramp(noise(verts, 10, seed + 4), .5, .6)
    for y in joints:
        near = 1 - ramp(np.abs(verts[:, 1] - y + .008 * (noise(verts, 5, seed + 2) - .5)), .004, .016)
        bite = bite + .02 * near
        wear = np.maximum(wear, near * .2)
    verts = verts - away * bite[:, None]
    faces = [(i * around + k, i * around + (k + 1) % around, (i + 1) * around + (k + 1) % around, (i + 1) * around + k)
             for i in range(len(rows) - 1) for k in range(around)]
    up = np.concatenate([[0], np.cumsum([math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(rows, rows[1:])])])
    arc = math.tau * max(r for r, _ in rows) * .85 / around
    flat = [[(k * arc, up[i]), ((k + 1) * arc, up[i]), ((k + 1) * arc, up[i + 1]), (k * arc, up[i + 1])]
            for i in range(len(rows) - 1) for k in range(around)]
    piece.add(verts, faces, shade, wear, mat, flat)

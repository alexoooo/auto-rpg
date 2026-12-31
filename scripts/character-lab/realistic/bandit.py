"""The Bandit's rags. Patterns in millimetres in the man's rest frame, +x left, -y front.
Run on the saved master to cut his clothes again; it leaves everything else in it alone.

Each piece is laid on what is under it (`Over`), from which it takes its fit and its skin weights. All cloth is one
material and all hide another: what tells two pieces apart, and the dirt and wear on them, are colours on their corners.
"""
import sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'art')]
import bmesh
import bpy
from math import cos, exp, pi, sin, tau
from mathutils import Euler, Vector, noise
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
from cloth import patch, refit
from rig import spread
from warrior import Pattern, angles, belt, blend, breast, finish, skirt

# A corner's colour is a byte, so a material is this bright and its corners say how much of that they have.
BRIGHT = .3
# How far apart each material's maps repeat, mm.
REPEAT = {'Homespun': 360, 'Cracked hide': 420, 'Pitted iron': 420}
RUST = (.092, .019, .015)
LINEN = (.150, .125, .088)
MOSS = (.056, .052, .032)
UMBER = (.052, .033, .022)
SOOT = (.046, .037, .029)
STRIPS = (.088, .060, .039)
HIDE = (.050, .029, .018)
TAN = (.078, .041, .021)
BLACK = (.018, .013, .010)
ROPE = (.165, .108, .055)
IRON = (.17, .16, .15)


# Turns a place before noise is read at it, whose lumps otherwise line up with the body and look like checked cloth.
ASKEW = Euler((.7, .5, .9)).to_matrix()


def ramp(x, *knots):
    """The height at `x` of the line through `knots`, level beyond its ends."""
    if x <= knots[0][0]:
        return knots[0][1]
    for (a, low), (b, high) in zip(knots, knots[1:]):
        if x <= b:
            return low + (high - low) * (x - a) / (b - a)
    return knots[-1][1]


def rough(p, *scales):
    """Smooth noise at `p`, -1 to 1, each of its lumps `scales` mm across along x, y and z."""
    return noise.noise(Vector((p.x / scales[0], p.y / scales[-2 if len(scales) > 2 else 0], p.z / scales[-1])))


class Over:
    """A surface that cloth is laid on: the body, or what is on it already."""
    def __init__(self, points, faces, weights):
        self.points = points
        self.faces = faces
        self.weights = weights
        self.tree = BVHTree.FromPolygons(points, faces)

    @classmethod
    def of(cls, obj, rig):
        names = {g.index: g.name for g in obj.vertex_groups if g.name in rig.data.bones}
        return cls([v.co * 1000 for v in obj.data.vertices], [tuple(f.vertices) for f in obj.data.polygons],
                   [{names[g.group]: g.weight for g in v.groups if g.group in names} for v in obj.data.vertices])

    def held(self, spot, face):
        """The skin weights of the surface at `spot` of `face`."""
        corners = self.faces[face]
        weights = {}
        for i, share in zip(corners, poly_3d_calc([self.points[i] for i in corners], spot)):
            for bone, weight in self.weights[i].items():
                weights[bone] = weights.get(bone, 0) + weight * share
        total = sum(weights.values())
        return {bone: weight / total for bone, weight in weights.items()}

    def out(self, centre, way, lift):
        """Where the ray from `centre` leaves the surface, and `lift` further, with the weights there."""
        spot, _, face, _ = self.tree.ray_cast(centre, way)
        assert spot, f'nothing over {centre} towards {way}'
        return spot + way.normalized() * lift, self.held(spot, face)

    def clear(self, p, gap, reach=12):
        """`p`, moved out where it is nearer the surface than `gap` or under it, and no farther than `reach` past its edge."""
        spot, normal, _, _ = self.tree.find_nearest(p)
        off = p - spot
        short = gap - off.dot(normal)
        beside = (off - normal * off.dot(normal)).length
        return p + normal * short if 0 < short < 90 and beside < reach else p


def drape(centres, ways, body, lift, over, gap, closed=False):
    """Rows of cloth `lift` off the body, from `centres` along `ways`, or `gap` outside `over` where that is farther out.
    It lies smoothly across what it covers and never cuts into it."""
    laid = [[body.out(c, w, lift) for c, w in zip(*row)] for row in zip(centres, ways)]
    far = []
    for row, cs, ws in zip(laid, centres, ways):
        far.append([])
        for (p, _), c, w in zip(row, cs, ws):
            spot, _, _, _ = over.tree.ray_cast(c + w.normalized() * 600, -w.normalized(), 600)
            far[-1].append(max((p - c).length, (spot - c).length + gap if spot else 0))
    least = far
    last = len(far[0]) - 1
    for _ in range(4):
        smooth = []
        for j, row in enumerate(far):
            above = far[max(0, j - 1)]
            below = far[min(len(far) - 1, j + 1)]
            smooth.append([max(least[j][i], (row[i] * 2 + above[i] + below[i] + row[i - 1 if i or closed else 0]
                                             + row[(i + 1) % (last + 1) if closed or i < last else last]) / 6) for i in range(last + 1)])
        far = smooth
    return [[(c + w.normalized() * d, weights) for (_, weights), c, w, d in zip(*row)] for row in zip(laid, centres, ways, far)]


def joined(one, other):
    """Both surfaces as one."""
    past = len(one.points)
    return Over(one.points + other.points, one.faces + [tuple(i + past for i in face) for face in other.faces], one.weights + other.weights)


class Cloth(Pattern):
    """A pattern whose corners are painted with `tone`, a colour or what gives one from a corner's place."""
    def __init__(self, body):
        super().__init__()
        self.body = body
        self.tone = UMBER
        self.colours = []

    def surface(self, rows, *, closed=False, reverse=False, solid=False):
        """Lays `rows`, their outside turned away from the body, or from their own middle where they are `solid`."""
        first = len(self.faces)
        super().surface(rows, closed=closed, reverse=reverse)
        points = [p for row in rows for p, _ in row]
        middle = sum(points, Vector()) / len(points)
        outward = 0
        for face in self.faces[first:]:
            a, b, c, d = [self.vertices[i] * 1000 for i in face]
            centre = (a + b + c + d) / 4
            outward += (c - a).cross(d - b).dot(centre - (middle if solid else self.body.tree.find_nearest(centre)[0]))
        if outward < 0:
            for i in range(first, len(self.faces)):
                self.faces[i] = self.faces[i][::-1]
                corners = slice(i * 4, i * 4 + 4)
                self.uvs[corners] = self.uvs[corners][::-1]
        self.colours += [self.tone(p) if callable(self.tone) else self.tone for p in points]

    def over(self):
        return Over([v * 1000 for v in self.vertices], self.faces, self.weights)

    def sew(self, name, rig, material):
        obj = super().sew(name, rig, material)
        tile(obj)
        paint(obj, self.colours)
        spread(obj, rig)
        return obj


def tile(obj):
    """Lays out the maps of `obj` so that they repeat as far apart as its material's do (`REPEAT`)."""
    data = obj.data
    uv = data.uv_layers.active.data
    cloth = 0
    laid = 0
    for face in data.polygons:
        loops = list(face.loop_indices)
        for i, j in zip(loops, loops[1:] + loops[:1]):
            cloth += (data.vertices[data.loops[i].vertex_index].co - data.vertices[data.loops[j].vertex_index].co).length * 1000
            laid += (uv[i].uv - uv[j].uv).length
    for corner in uv:
        corner.uv *= cloth / laid / REPEAT[data.materials[0].name]


def paint(obj, colours):
    """Colours each corner of `obj`: darker in a fold and lighter on a ridge or a worn edge, and dirtier in blotches."""
    data = obj.data
    near = [Vector() for _ in data.vertices]
    count = [0] * len(near)
    faces = {}
    for f in data.polygons:
        for edge in f.edge_keys:
            faces[edge] = faces.get(edge, 0) + 1
    for a, b in faces:
        for i, j in ((a, b), (b, a)):
            near[i] += data.vertices[j].co - data.vertices[i].co
            count[i] += 1
    edge = {i for pair, n in faces.items() if n == 1 for i in pair}
    attribute = data.color_attributes.new('Wear', 'FLOAT_COLOR', 'POINT')
    for i, (v, colour) in enumerate(zip(data.vertices, colours)):
        p = v.co * 1000
        ridge = -near[i].dot(v.normal) / max(1, count[i]) * 1000
        shade = 1 + max(-.6, min(.7, ridge * .28)) + .45 * rough(ASKEW @ p, 90, 90) + .35 * rough(ASKEW @ p, 26, 26)
        if i in edge:
            shade *= 1.45
        attribute.data[i].color = (*(max(0, min(1, c * shade / BRIGHT)) for c in colour), 1)


FABRICS = Path(__file__).resolve().parents[3] / 'assets/character-lab/fabrics'
# The side a fabric's maps are kept at: the closest a level is seen from shows no more of it.
GRAIN = 512


def photograph(name):
    """A map of a photographed fabric, its numbers as they are in the file, `GRAIN` across."""
    import numpy as np
    image = bpy.data.images.load(str(FABRICS / f'{name}_1k.jpg'))
    image.colorspace_settings.name = 'Non-Color'
    image.scale(GRAIN, GRAIN)
    pixels = np.empty(GRAIN * GRAIN * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(-1, 4)


def tileable(name, pixels, colour):
    if name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[name])
    image = bpy.data.images.new(name, width=GRAIN, height=GRAIN)
    image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


def shade(fabric, contrast):
    """A fabric's own light and dark about `BRIGHT`, its colour left out."""
    import numpy as np
    pixels = photograph(f'{fabric}_diff')
    light = (pixels[:, :3] ** 2.2) @ (.2126, .7152, .0722)
    pixels[:, :3] = (np.clip(BRIGHT * (light / light.mean()) ** contrast, 0, 1) ** (1 / 2.2))[:, None]
    return tileable(f'{fabric} shade', pixels, True)


def painted(name, source, roughness, fabric=None, contrast=1, creased=False):
    """A material as bright as `BRIGHT` whose colour is its corners', with the grain of `source`.
    `fabric` lends it its light and dark, and, where it is `creased`, its normals too."""
    material = finish(name, source, (BRIGHT,) * 3, 0, roughness)
    tree = material.node_tree
    for node in [node for node in tree.nodes if node.type in ('VERTEX_COLOR', 'MIX') or node.name == 'Fabric']:
        tree.nodes.remove(node)
    wear = tree.nodes.new('ShaderNodeVertexColor')
    wear.layer_name = 'Wear'
    mix = tree.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1
    colours = [socket for socket in mix.inputs if socket.type == 'RGBA']
    colours[0].default_value = (BRIGHT, BRIGHT, BRIGHT, 1)
    tree.links.new(wear.outputs['Color'], colours[1])
    result, = [socket for socket in mix.outputs if socket.type == 'RGBA']
    tree.links.new(result, tree.nodes['Principled BSDF'].inputs['Base Color'])
    if fabric:
        weave = tree.nodes.new('ShaderNodeTexImage')
        weave.name = 'Fabric'
        weave.image = shade(fabric, contrast)
        tree.links.new(weave.outputs['Color'], colours[0])
    if creased:
        bump, = [node for node in tree.nodes if node.type == 'NORMAL_MAP']
        bump.inputs['Color'].links[0].from_node.image = tileable(f'{fabric} normals', photograph(f'{fabric}_nor_gl'), False)
    return material


def loose(source, name, rig, material, where, lift, tone, fine=lambda p: True):
    """The body's surface where `where` holds, let out by `lift`, each side of its faces halved where it is `fine`."""
    obj = patch(source, name, lambda p: where(p * 1000), 0, material, rig)
    obj.modifiers.remove(obj.modifiers['Seam thickness'])
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if all(fine(v.co * 1000) for v in e.verts)], cuts=1, use_grid_fill=True)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.normal_update()
    moved = [(v, v.normal.copy() * lift(v.co * 1000, v.normal) / 1000) for v in bm.verts]
    for v, by in moved:
        v.co += by
    bm.to_mesh(obj.data)
    bm.free()
    tile(obj)
    for face in obj.data.polygons:
        face.use_smooth = True
    obj.data.update()
    paint(obj, [tone(v.co * 1000) for v in obj.data.vertices])
    spread(obj, rig)
    return obj


class Limb:
    """The way down a limb between two joints: a place on it is a distance down, an angle round it and a lift off `over`."""
    def __init__(self, rig, over, start, end):
        self.over = over
        self.start, end = [rig.data.bones[name].head_local * 1000 for name in (start, end)]
        self.length = (end - self.start).length
        self.down = (end - self.start).normalized()
        self.front = (Vector((0, -1, 0)) - self.down * -self.down.y).normalized()
        self.side = self.down.cross(self.front)

    def at(self, t, a, lift):
        way = self.front * cos(a) + self.side * sin(a)
        return self.over.out(self.start + self.down * t, way, lift)

    def ring(self, t, lift, count=24):
        return [self.at(t, a, lift) for a in angles(count)]

    def wound(self, start, end, pitch, lift, ridge, count=24, steps=5):
        """Rows of a strip wound about the limb, each turn lapping over the one before."""
        rows = []
        for k in range(int((end - start) / pitch * steps) + 1):
            t = start + k * pitch / steps
            row = []
            for i, a in enumerate(angles(count)):
                turn = (k / steps + i / count + .06 * sin(3 * a + k)) % 1
                row.append(self.at(t, a, lift + ridge * (1 - turn) + 1.5 * sin(2 * a + k * .7)))
            rows.append(row)
        return rows


def trousers(source, rig, material):
    def lift(p, normal):
        base = ramp(p.z, (180, 6), (400, 8), (440, 26), (470, 33), (540, 24), (640, 21), (800, 22), (930, 15), (1030, 11))
        inward = max(0, -normal.x if p.x > 0 else normal.x)
        crease = 7 * rough(p, 80, 80, 26) * ramp(p.z, (420, 0), (470, 1), (640, 1), (760, .3))
        hang = 5 * rough(p + Vector((p.z * .35, 0, 0)), 34, 60, 160) * ramp(p.z, (500, 0), (700, 1), (950, .4))
        return base * (1 - .6 * inward) + crease + hang

    def tone(p):
        dirt = ramp(p.z, (420, .62), (560, .8), (700, 1))
        return tuple(c * dirt for c in MOSS)
    return loose(source, 'patched-trousers__cloth', rig, material,
                 lambda p: 130 < p.z < 1109 and abs(p.x) < 310, lift, tone, lambda p: 330 < p.z < 960)


def knees(rig, over, cloth):
    """Squares of other cloth sewn over the holes."""
    for side, down, round_, wide, high, tone in [('l', .95, -.1, .62, 60, UMBER), ('r', .62, .35, .55, 56, STRIPS), ('r', 1, -.2, .5, 42, RUST)]:
        limb = Limb(rig, over, 'thigh_' + side, 'calf_' + side)
        cloth.tone = tone
        rows = []
        for j in range(7):
            v = 1 - j / 3
            row = []
            for i in range(8):
                u = i / 3.5 - 1
                fray = 1 + .14 * noise.noise(Vector((i * .9 + down * 9, j * .9, wide * 40)))
                row.append(limb.at(down * limb.length - v * high * fray, round_ + u * wide * fray, 3.5))
            rows.append(row)
        cloth.surface(rows)
        cloth.tone = LINEN
        rim = rows[0] + [row[-1] for row in rows[1:]] + rows[-1][-2::-1] + [row[0] for row in rows[-2:0:-1]]
        centre = sum((p for p, _ in rim), Vector()) / len(rim)
        for p, weights in rim[::2]:
            across = (p - centre).normalized() * 6
            cloth.welt([(over.clear(p - across, 5), weights), (over.clear(p + across, 2), weights)], 1.6)


def shirt(source, body, rig, material):
    b = rig.data.bones
    ends = {}
    for side in 'lr':
        ends[side] = Limb(rig, body, 'upperarm_' + side, 'lowerarm_' + side)

    def along(p):
        limb = ends['l' if p.x > 0 else 'r']
        return (p - limb.start).dot(limb.down) / limb.length if abs(p.x) > 205 else 0

    def lift(p, normal):
        arm = ramp(abs(p.x), (170, 0), (240, 1))
        fold = 6 * rough(p, 60, 60, 24) + 3 * rough(p, 25, 40, 25)
        return 13 + arm * (11 + fold)
    neck = b['neck_01'].head_local.z * 1000
    linen = loose(source, 'rolled-shirt__cloth', rig, material, lambda p: 949 < p.z < neck - 15 and along(p) < .84,
          lift, lambda p: LINEN, lambda p: abs(p.x) > 150)
    cloth = Cloth(body)
    cloth.tone = tuple(c * 1.08 for c in LINEN)
    for limb in ends.values():
        # The sleeve's end, rolled up over itself twice.
        rows = []
        for t, r in [(.72, 24), (.725, 36), (.745, 39), (.77, 37), (.775, 33), (.79, 40), (.82, 41), (.85, 38), (.865, 30), (.86, 8)]:
            rows.append([limb.at(limb.length * (t + .012 * sin(2 * a)), a, r + 2.5 * sin(5 * a + t * 60)) for a in angles(28)])
        cloth.surface(rows, closed=True)
    rows = []
    for h, r in [(24, 2), (28, 7), (24, 11), (8, 11), (-8, 13), (-18, 13)]:
        rows.append([body.out(Vector((0, -14, 1606 + h - 14 * cos(a))), Vector((sin(a), -cos(a), 0)), r) for a in angles(40)])
    cloth.surface(rows, closed=True)
    cloth.sew('rolled-shirt__rolls', rig, material)
    return Over.of(linen, rig)


def vest(body, legs, sleeves, hide, cloth):
    """A jerkin cut low at the neck, its skirt torn into strips, under a short torn cape."""
    ring = angles(56)

    def top(a):
        turn = min(a, tau - a)
        return 1585 + 23 * sin(a)**2 - 215 * sin(a)**12 - 150 * exp(-(turn / .3)**2) - 70 * exp(-((pi - turn) / .75)**2)
    rows = []
    for t in (0, .1, .2, .32, .44, .56, .68, .8, .9, .97, 1):
        row = []
        for a in ring:
            z = 1085 + t * (top(a) - 1085)
            p, weights = breast(a, z, 0)
            row.append((body.clear(p, 19), weights) if t == 1 else
                       (p + Vector((sin(a), -cos(a), 0)) * (2 + 3.5 * rough(p, 70, 70, 24)), weights))
        rows.append(row)
    hide.tone = HIDE
    hide.surface(rows, closed=True)
    hide.tone = TAN
    hide.welt(rows[-1], 3.5, closed=True)
    for a in (.62, -.62, 1.5, -1.5, pi - .7, pi + .7):
        hide.tone = BLACK
        hide.welt([breast(a, z, 3.5) for z in range(1090, 1360, 30)], 2.2)
    hide.tone = TAN
    # The opening down the chest, and the thong that laces it.
    for a in (-.05, .05):
        hide.welt([breast(a, z, 5) for z in range(1090, 1440, 25)], 3)
    cloth.tone = STRIPS
    for z in range(1165, 1425, 44):
        for s in (-1, 1):
            cloth.welt([breast(s * .11, z, 6), breast(0, z + 13, 11), breast(-s * .11, z + 26, 6)], 2.6)
    # The skirt: strips that lap, each torn off at its own length.
    for sign, side in [(1, 'l'), (-1, 'r')]:
        for k in range(7):
            length = .80 + .34 * noise.noise(Vector((k * 1.73 + .4, sign * 3.1, .5)))
            tone = (HIDE, UMBER, HIDE)[k % 3]
            hide.tone = lambda p, tone=tone: tuple(c * ramp(p.z, (740, .7), (950, 1.05)) for c in tone)
            rows = []
            for j in range(9):
                row = []
                for i in range(7):
                    a = min(1, max(0, (k + i / 6 * 1.16 - .08) / 7))
                    torn = 1 - .34 * abs(noise.noise(Vector((i * 1.37 + k * 5.1, sign * 7.3, 2.2)))) - .12 * (i in (0, 6))
                    p, weights = skirt(sign, side, j / 8 * length * torn, a,
                                       (3 + 5 * (k % 2) + 4 * sin(i * 1.05 + k)) * min(1, j / 3))
                    row.append((p if j < 2 else legs.clear(p, 5 + 4 * (k % 2)), weights))
                rows.append(row)
            hide.surface(rows)
    under = joined(hide.over(), sleeves)
    # The cape is star-shaped about the breastbone: over the shoulders, and down the chest and the back.
    heart = Vector((0, -15, 1490))
    ways = []
    for j in range(11):
        t = j / 10
        ways.append([])
        for i, a in enumerate(angles(72)):
            s = sin(a)
            low = -.06 + .20 * s * s - (.50 if cos(a) < 0 else .32) * cos(a)**2
            torn = .24 * noise.noise(Vector((i * .61, 4.2, .3))) + .11 * (i % 3 == 0)
            e = .92 + (low + torn - .92) * t
            ways[-1].append(Vector((s * cos(e), -cos(a) * cos(e), sin(e))))
    rows = drape([[heart] * 72] * 11, ways, body, 28, under, 6, closed=True)
    rows = [[(p + way * (3.5 * sin(9 * a + j * .2) * j / 10 + 2.5 * sin(4 * a + 1) + 2.5), weights)
             for (p, weights), way, a in zip(row, line, angles(72))] for j, (row, line) in enumerate(zip(rows, ways))]
    cloth.tone = lambda p: tuple(c * ramp(p.z, (1380, .72), (1560, 1)) for c in SOOT)
    cloth.surface(rows, closed=True)
    rows = []
    for h, r in [(16, 12), (22, 17), (17, 24), (7, 21), (0, 29), (-12, 35), (-26, 31), (-34, 22)]:
        rows.append([body.out(Vector((0, -20, 1606 + h - 34 * cos(a))), Vector((sin(a), -cos(a), 0)),
                              r + 3 * sin(4 * a + h * .1) + 2 * sin(9 * a)) for a in angles(48)])
    cloth.surface(rows, closed=True)
    return cloth.over()


def baldric(body, under, hide, iron):
    """A strap from the left hip over the right shoulder and back to the hip: a loop about the middle of the trunk."""
    middle = Vector((8, -18, 1362))
    up = Vector((-.43, 0, .90)).normalized()
    across = Vector((.90, 0, .43)).normalized()
    turns = [2.62 * (k / 21 - 1) for k in range(43)]
    rows = drape([[middle + across * offset for offset in (-20, -18, 0, 18, 20)] for _ in turns],
                 [[up * cos(turn) - Vector((0, 1, 0)) * sin(turn)] * 5 for turn in turns], body, 24, under, 7)
    for row in rows:
        for i in (0, -1):
            p, weights = row[i]
            row[i] = (p - (p - middle).normalized() * 6, weights)
    hide.tone = TAN
    hide.surface(rows)
    iron.tone = IRON
    for k in (4, 9, 30, 35, 39):
        iron.stud(rows[k][2], 5)


def shoulder(rig, cape, hide, iron):
    limb = Limb(rig, cape, 'upperarm_r', 'lowerarm_r')
    centre = limb.start + Vector((12, 0, -6))
    out = Vector((-1, 0, .75)).normalized()
    fore = Vector((0, -1, 0))
    over = out.cross(fore)
    rows = []
    for j in range(8):
        e = 1.02 * j / 7
        row = []
        for a in angles(28):
            way = out * cos(e) + (fore * cos(a) * 1.1 + over * sin(a)) * sin(e)
            r = 112 + 9 * cos(e * 1.5) + (5 if j == 6 else 0)
            dent = 13 * exp(-((e - .5)**2 / .03 + (min(abs(a - 1.1), tau - abs(a - 1.1)))**2 / .16))
            p = centre + way.normalized() * (r - dent)
            along = (p - limb.start).dot(limb.down)
            row.append((p, blend('clavicle_r', 'upperarm_swing_r', (along + 91) / 183)))
        rows.append(row)
    iron.tone = IRON
    iron.surface(rows, closed=True)
    iron.welt(rows[-1], 3.5, closed=True)
    for i in range(1, 28, 4):
        iron.stud(rows[5][i], 5)
    hide.tone = HIDE
    hide.surface([[(centre + (p - centre) * f, w) for p, w in rows[-1]] for f in (.97, 1.05, 1.05, .93)], closed=True)


def wraps(rig, body, cloth):
    for side in 'lr':
        limb = Limb(rig, body, 'lowerarm_' + side, 'hand_' + side)
        cloth.tone = STRIPS
        rows = limb.wound(limb.length * .40, limb.length * .95, 25, 4, 6)
        rows = [limb.ring(limb.length * .39, 1)] + rows + [limb.ring(limb.length * .96, 1)]
        cloth.surface(rows, closed=True)
        # The strip's loose end, tucked under and hanging.
        cloth.surface([[limb.at(limb.length * (.47 + .02 * k), 2.4 + .35 * k + da, 11 + k) for da in (-.12, .12)] for k in range(5)])


def pouch(a, high, wide, deep, tall, hide, iron):
    base, _ = belt(a, high, 8)
    out = Vector((sin(a), -cos(a), 0))
    across = Vector((cos(a), sin(a), 0))
    held = {'pelvis': 1}

    def ring(z, size, push=0):
        row = []
        for t in angles(20):
            x, y = [abs(f(t))**.55 * (1 if f(t) > 0 else -1) for f in (cos, sin)]
            row.append((base + across * (x * wide * size / 2) + out * ((y + 1) * deep * size / 2 + push) - Vector((0, 0, z)), held))
        return row
    hide.tone = TAN
    hide.surface([ring(0, .05, deep * .45), ring(0, .86), ring(tall * .12, .95), ring(tall * .55, 1.06), ring(tall * .9, .98),
                  ring(tall, .8, 3), ring(tall * 1.01, .05, deep * .45)], closed=True, solid=True)
    hide.tone = HIDE
    flap = []
    for z, y in [(-4, .1), (-7, .5), (-5, 1.0), (tall * .1, 1.17), (tall * .35, 1.24), (tall * .56, 1.22), (tall * .6, 1.13)]:
        flap.append([(base + across * (u * wide * (.56 - .12 * max(0, z / tall))) + out * (deep * y) - Vector((0, 0, z + 7 * u * u)), held)
                     for u in (-1, -.6, 0, .6, 1)])
    hide.surface(flap)
    hide.tone = BLACK
    hide.welt([row[0] for row in flap[2:]] + [p for p in flap[-1]] + [row[-1] for row in flap[:1:-1]], 2)
    iron.tone = IRON
    iron.stud((base + out * (deep * 1.27) - Vector((0, 0, tall * .5)), held), 6)


def girdle(legs, hem, hide, cloth, iron):
    hide.tone = TAN
    rows = [[belt(a, h, lift) for a in angles(56)] for h, lift in [(-27, -16), (-25, 0), (0, 2), (25, 0), (27, -20)]]
    hide.surface(rows, closed=True)
    hide.tone = BLACK
    for row in (rows[1], rows[-2]):
        hide.welt(row, 2.5, closed=True)
    iron.tone = IRON
    iron.welt([belt(a, h, 8) for a, h in [(-.19, -24), (.19, -24), (.19, 24), (-.19, 24)]], 5, closed=True)
    iron.welt([belt(a, 0, 8) for a in (-.19, 0, .2)], 3.5)
    # A second, thinner belt slung over one hip carries the pouches.
    hide.tone = HIDE
    hide.surface([[belt(a, h - 26 - 24 * sin(a), 7 + lift) for a in angles(56)] for h, lift in [(-14, -8), (-12, 2), (12, 2), (14, -8)]], closed=True)
    pouch(1.02, -48, 82, 40, 92, hide, iron)
    pouch(2.05, -52, 70, 36, 78, hide, iron)
    # A coil of rope at the other hip.
    cloth.tone = ROPE
    for k in range(4):
        a = -1.75 + .05 * k
        out = Vector((sin(a), -cos(a), 0))
        across = Vector((cos(a), sin(a), 0))
        base, _ = belt(a, -98 - 5 * k, 17 + 8 * (k % 2) + 3 * k)
        cloth.welt([(base + across * (47 + 3 * k) * sin(t) + Vector((0, 0, (82 - 4 * k) * cos(t))) + out * (4 * sin(3 * t + k)), {'pelvis': 1})
                    for t in angles(24)], 6.5, closed=True)
    cloth.welt([belt(-1.70, h, 24 + 10 * sin((h + 30) / 60 * pi)) for h in (-50, -30, 0, 26)], 6)
    # The red rag, tucked in at the front of the hip.
    cloth.tone = RUST
    rows = []
    for j in range(12):
        row = []
        for i in range(6):
            t = j / 11 * (.86 - .13 * abs(noise.noise(Vector((i * 1.9, 9, 0)))) - .08 * (i % 2))
            p, weights = skirt(-1, 'r', t, .27 + (i / 5 - .5) * (.10 + .07 * j / 11), 17 + 5 * sin(i * 1.9 + j * .35))
            row.append((hem.clear(legs.clear(p, 12), 8), weights))
        rows.append(row)
    cloth.surface(rows)


def boots(rig, body, hide, cloth, iron):
    """Low shoes, and the shins bound in cloth with straps about it."""
    for sign, side in [(1, 'l'), (-1, 'r')]:
        outline = [[v.co * 1000 for v in bpy.data.objects['boots__' + side].data.vertices[k * 32:(k + 1) * 32]] for k in range(4)]
        foot = {'foot_' + side: 1}
        calf = {'calf_' + side: 1}

        def shoe(z, out=0):
            """The outline of the foot at height `z`."""
            for low, high in zip(outline, outline[1:]):
                if z <= high[0].z:
                    break
            f = min(1, max(0, (z - low[0].z) / (high[0].z - low[0].z)))
            row = [p.lerp(q, f) for p, q in zip(low, high)]
            centre = sum(row, Vector()) / len(row)
            row = [p + (p - centre).normalized() * out for p in row]
            for p in row:
                p.z = z
            return row

        def crease(p):
            return p + Vector((0, 0, 1)) * 4 * rough(p, 30, 22, 30) + Vector((p.x - sign * 211, 0, 0)).normalized() * 3 * rough(p, 40, 22, 30)
        hide.tone = lambda p: tuple(c * ramp(p.z, (30, .75), (90, 1.05)) for c in UMBER)
        hide.surface([[(crease(p), blend('foot_' + side, 'calf_' + side, (z - 120) / 60)) for p in shoe(z)]
                      for z in (34, 48, 62, 76, 90, 104, 118, 134, 150)], closed=True)
        hide.tone = BLACK
        hide.surface([[(p, foot) for p in shoe(z, out)] for z, out in [(15, -30), (15, 0), (18, 4), (33, 4), (37, 0)]], closed=True)
        limb = Limb(rig, body, 'calf_' + side, 'foot_' + side)
        cloth.tone = lambda p: tuple(c * ramp(p.z, (150, .7), (420, 1.05)) for c in STRIPS)
        rows = limb.wound(118, limb.length - 62, 36, 17, 8, count=26)
        cloth.surface([limb.ring(112, 10, 26)] + rows + [limb.ring(limb.length - 58, 18, 26)], closed=True)
        # A sock, seen where the ankle bends away from the shoe.
        cloth.surface([[(p, blend('foot_' + side, 'calf_' + side, (z - 95) / 50)) for p in shoe(z, -6)] for z in (84, 100, 116, 132, 150)], closed=True)
        # The shoe's top, folded down over the binding.
        hide.tone = TAN
        rows = []
        for h, lift in [(150, 12), (171, 21), (180, 27), (176, 32), (158, 31), (148, 27)]:
            rows.append([(p + Vector((0, 0, 5 * sin(3 * a))), calf) for a, (p, _) in
                         zip(angles(26), limb.ring(limb.length - (h - 78), lift, 26))])
        hide.surface(rows, closed=True)
        for t, tilt in [(150, .12), (232, -.10), (318, .10)]:
            rows = []
            for h, lift in [(-13, 19), (-12, 28), (12, 28), (13, 19)]:
                rows.append([limb.at(t + h + 60 * tilt * sin(a), a, lift) for a in angles(26)])
            hide.tone = HIDE
            hide.surface(rows, closed=True)
            iron.tone = IRON
            face = -sign * .9
            iron.welt([limb.at(t + h + 60 * tilt * sin(face + da), face + da, 32) for da, h in [(-.17, -15), (.17, -15), (.17, 15), (-.17, 15)]],
                      2.8, closed=True)


def scarf(body, cape, cloth):
    """A cloth bound over the head and knotted behind it."""
    crown = Vector((0, -55, 1788))
    count = 48

    def rim(a):
        c = cos(a)
        return .20 * c if c > 0 else -.62 * abs(c)**1.4
    heights = [0, .02, .06, .12, .17, .2, .3, .42, .55, .7, .85, .97]
    reach = [[(body.out(crown, Vector((sin(a) * cos(e), -cos(a) * cos(e), sin(e))), 0)[0] - crown).length
              for a in angles(count) for e in [rim(a) + t * (pi / 2 - rim(a))]] for t in heights]
    for _ in range(3):
        reach = [[(row[i - 1] + 2 * row[i] + row[(i + 1) % count]) / 4 for i in range(count)] for row in reach]
    rows = []
    for t, row in zip(heights, reach):
        band = ramp(t, (0, 3), (.02, 9), (.06, 11), (.12, 11), (.17, 9), (.2, 6), (.3, 9), (1, 9))
        line = []
        for a, r in zip(angles(count), row):
            e = rim(a) + t * (pi / 2 - rim(a))
            pull = max(0, -cos(a))
            fold = 1.6 * sin(13 * a + 7 * t) * (1 + 1.4 * pull) * (1 - t) + 2.5 * sin(4 * a + 11 * t) * t
            way = Vector((sin(a) * cos(e), -cos(a) * cos(e), sin(e)))
            line.append((crown + way * (r + band + fold), {'head': 1}))
        rows.append(line)
    # Undyed: the scarf's entry gives its colour.
    cloth.tone = LINEN
    cloth.surface(rows + [[(crown + Vector((0, 0, reach[-1][0] + 9)), {'head': 1})] * count], closed=True)
    knot = rows[3][count // 2][0] + Vector((0, 10, -6))
    for at, size in [(Vector((0, 6, 0)), (17, 15, 19)), (Vector((17, 2, -4)), (17, 11, 13)), (Vector((-17, 2, -2)), (18, 11, 12))]:
        cloth.surface([[(knot + at + Vector((size[0] * cos(a) * cos(b), size[1] * sin(a) * cos(b), size[2] * sin(b))), {'head': 1})
                        for a in angles(12)] for b in (-1.5, -.8, -.3, .3, .8, 1.5)], closed=True, solid=True)
    for s, length in [(1, 205), (-1, 165)]:
        rows = []
        for j in range(11):
            t = j / 10
            row = []
            for i in range(5):
                u = i / 4 - .5
                z = -t * length * (1 - .12 * abs(noise.noise(Vector((i * 2.3, s, 5)))) * t)
                p = knot + Vector((s * (6 + 34 * t) + u * (22 + 34 * t), 12 + 30 * t + 5 * sin(u * 6 + 4 * t + s), z))
                p = body.clear(cape.clear(p, 9), 14)
                row.append((p, blend('head', 'neck_01', t / .5) if t < .5 else blend('neck_01', 'spine_03', (t - .5) / .5)))
            rows.append(row)
        cloth.surface(rows)


def hood(body, under, cloth):
    """A deep hood, open at the face, whose skirt lies on the shoulders over what is `under` it."""
    count = 41
    middle = Vector((0, -60, 0))
    levels = [(1782, e) for e in (1.45, 1.2, .95, .75, .6, .45, .3, .15, 0)] + [(z, 0) for z in (1762, 1742, 1722, 1702, 1684, 1668)]

    def ways(gap):
        return [gap + (tau - 2 * gap) * i / (count - 1) for i in range(count)]
    rows = []
    for z, e in levels:
        height = z + 100 * sin(e)
        gap = ramp(height, (1668, .62), (1690, .85), (1722, .98), (1775, .95), (1800, .72), (1818, .4), (1830, .15), (1838, .02))
        centre = middle + Vector((0, 0, z))
        row = []
        for a in ways(gap):
            way = Vector((sin(a) * cos(e), -cos(a) * cos(e), sin(e)))
            r = (body.out(centre, way, 0)[0] - centre).length
            back = max(0, -cos(a))
            row.append([centre, way, max(r + 15 + 12 * back * cos(e), 84 if z < 1720 else 0)])
        rows.append(row)
    for _ in range(3):
        rows = [[[c, w, (2 * r + rows[max(0, j - 1)][i][2] + rows[min(len(rows) - 1, j + 1)][i][2]
                         + row[max(0, i - 1)][2] + row[min(count - 1, i + 1)][2]) / 6] for i, (c, w, r) in enumerate(row)]
                for j, row in enumerate(rows)]
    laid = []
    for j, row in enumerate(rows):
        line = []
        for i, (c, w, r) in enumerate(row):
            fold = 2.2 * sin(i * .9 + j * .35) * cos(levels[j][1]) + 3 * rough(c + w * r, 60, 45)
            line.append(body.clear(c + w * (r + fold), 8))
        laid.append(line)
    for reach, gap in [(92, .42), (108, .3), (126, .22), (142, .2)]:
        line = []
        for i, a in enumerate(ways(gap)):
            wide = reach * (1 + .12 * abs(sin(a))) + 5 * noise.noise(Vector((i * .7, reach, 3)))
            above = middle + Vector((sin(a) * wide, -cos(a) * wide, 1900))
            spots = [spot for spot, _, _, _ in (over.tree.ray_cast(above + Vector((0, 0, -225)), Vector((0, 0, -1))) for over in (body, under)) if spot]
            line.append(max(spots, key=lambda p: p.z) + Vector((0, 0, 13 + 3 * sin(i * 1.1))))
        laid.append(line)
    for _ in range(3):
        for j in range(len(levels) - 1, len(laid) - 1):
            laid[j] = [(p * 2 + laid[j - 1][i] + laid[j + 1][i]) / 4 for i, p in enumerate(laid[j])]
    laid = [[under.clear(body.clear(p, 8), 9, 25) for p in line] for line in laid]

    def held(p):
        return blend('neck_01', 'head', (p.z - 1650) / 45) if p.z > 1650 else blend('spine_03', 'neck_01', (p.z - 1600) / 50)
    rows = []
    for line in laid:
        # Its edge is turned in.
        ends = []
        for p, q in [(line[0], line[1]), (line[-1], line[-2])]:
            inward = Vector((middle.x - p.x, middle.y - p.y, 0)).normalized()
            along = (q - p).normalized()
            ends.append([p + inward * 5 - along * 2, p + inward * 8 + along * 14])
        rows.append([(p, held(p)) for p in [ends[0][1], ends[0][0], *line, ends[1][0], ends[1][1]]])
    top = Vector((0, -58, max(p.z for p in laid[0]) + 2))
    cloth.tone = SOOT
    cloth.surface([[(top, {'head': 1})] * len(rows[0])] + rows)


def beard(body, rig):
    """A short beard and moustache of the hair's own picture, whose strands end where the picture thins out."""
    locks = Pattern()
    centre = Vector((0, -70, 0))
    # Where in the picture the strands hang straight down, the way across it and the way down, of its width.
    left, right, root, tip = 1530 / 2048, 1780 / 2048, 640 / 2048, 1010 / 2048
    across = []

    def skin(a, z):
        # The farthest of three, as one alone can go in between the lips.
        spots = [body.tree.ray_cast(centre + Vector((sin(a) * 400, -cos(a) * 400, z + dz)), Vector((-sin(a), cos(a), 0)), 400)[0]
                 for dz in (-6, 0, 6)]
        return max((Vector((spot.x, spot.y, 0)) - centre).length for spot in spots if spot)

    def lay(arc, top, bottom, lift, count, steps, start=0):
        rows = []
        for j in range(steps + 1):
            t = start + (1 - start) * j / steps
            row = []
            for i in range(count):
                a = arc * (2 * i / (count - 1) - 1)
                z = top(abs(a)) + (bottom(abs(a)) - top(abs(a))) * t
                # Under the jaw it hangs from the jaw's edge.
                edge = ramp(abs(a), (0, 1652), (.5, 1660), (1, 1676), (1.5, 1700))
                r = skin(a, max(z, edge)) + lift(t) - max(0, edge - z) * .35 + 1.2 * noise.noise(Vector((i * .8, j * .3, start)))
                row.append((centre + Vector((sin(a) * r, -cos(a) * r, z)), {'head': 1}))
            rows.append(row)
        locks.surface(rows)
        folds = arc * 2 * 95 / 45
        for j in range(steps):
            for i in range(count - 1):
                def u(k):
                    x = k / (count - 1) * folds % 2
                    return left + (right - left) * (x if x < 1 else 2 - x)
                a, b = u(i), u(i + 1)
                v, w = (root + (tip - root) * (start + (1 - start) * k / steps) for k in (j, j + 1))
                across.extend([(a, 1 - v), (b, 1 - v), (b, 1 - w), (a, 1 - w)])

    def cheek(a):
        return ramp(a, (0, 1674), (.22, 1674), (.38, 1694), (.8, 1694), (1.2, 1712), (1.55, 1752))

    def end(a):
        return ramp(a, (0, 1618), (.4, 1624), (.9, 1650), (1.2, 1674), (1.55, 1700))
    lay(1.55, cheek, end, lambda t: ramp(t, (0, -1), (.12, 3), (.5, 6), (1, 5)), 49, 8)
    lay(1.5, lambda a: cheek(a) - 6, lambda a: end(a) - 6, lambda t: ramp(t, (0, -1), (.2, 6), (.6, 10), (1, 9)), 43, 6)
    lay(1.2, lambda a: cheek(a) - 16, lambda a: end(a) + 9, lambda t: ramp(t, (0, 1), (.3, 9), (1, 13)), 37, 5)
    lay(.44, lambda a: ramp(a, (0, 1708), (.2, 1706), (.44, 1694)), lambda a: ramp(a, (0, 1692), (.2, 1688), (.44, 1662)),
        lambda t: ramp(t, (0, -1), (.3, 4), (1, 6)), 17, 4)
    obj = locks.sew('short-beard__hair', rig, bpy.data.materials['Human.short02'])
    for corner, uv in zip(obj.data.uv_layers.active.data, across):
        corner.uv = uv
    return obj


SET = ('headscarf', 'hood', 'short-beard', 'rolled-shirt', 'leather-vest', 'wrist-wraps', 'pouch-belt', 'patched-trousers', 'wrapped-boots')


def dress(rig):
    for obj in list(bpy.data.objects):
        if obj.name.split('__')[0] in SET:
            bpy.data.objects.remove(obj, do_unlink=True)
    homespun = painted('Homespun', 'Padded linen', .9, 'hessian_230', 1)
    cowhide = painted('Cracked hide', 'Oiled oxhide', .66, 'fabric_leather_02', 1.6, creased=True)
    iron = painted('Pitted iron', 'Tempered plate', .5)
    source = bpy.data.objects['base__anatomy']
    body = Over.of(source, rig)

    def cut(garment, make):
        cloth, hide, metal = (Cloth(body) for _ in range(3))
        made = make(cloth, hide, metal)
        for part, pattern, material in [('cloth', cloth, homespun), ('hide', hide, cowhide), ('iron', metal, iron)]:
            if pattern.vertices:
                pattern.sew(f'{garment}__{part}', rig, material)
        return made
    legs = Over.of(trousers(source, rig, homespun), rig)
    patches = Cloth(body)
    knees(rig, legs, patches)
    patches.sew('patched-trousers__patches', rig, homespun)
    sleeves = shirt(source, body, rig, homespun)

    def jerkin(cloth, hide, metal):
        cape = vest(body, legs, sleeves, hide, cloth)
        hem = hide.over()
        baldric(body, joined(cape, hem), hide, metal)
        under = joined(cape, hide.over())
        shoulder(rig, cape, hide, metal)
        return under, hem
    cape, hem = cut('leather-vest', jerkin)
    cut('wrist-wraps', lambda cloth, hide, metal: wraps(rig, body, cloth))
    cut('pouch-belt', lambda cloth, hide, metal: girdle(legs, hem, hide, cloth, metal))
    cut('wrapped-boots', lambda cloth, hide, metal: boots(rig, body, hide, cloth, metal))
    cut('headscarf', lambda cloth, hide, metal: scarf(body, cape, cloth))
    cut('hood', lambda cloth, hide, metal: hood(body, cape, cloth))
    beard(body, rig)


if __name__ == '__main__':
    refit(dress)

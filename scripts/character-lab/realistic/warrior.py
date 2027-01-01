"""The Warrior's harness. Patterns in millimetres in the man's rest frame, +x left, -y front.
Run on the saved master to refit the clothes without replacing its anatomy or actions.
"""
import sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'art')]
from functools import partial
from math import cos, sin, pi, tau
import bpy
from mathutils import Vector
from boots import fit_toes
from cloth import refit
from fabrics import coloured, tile


def blend(a, b, f):
    f = min(1, max(0, f))
    return {a: 1 - f, b: f}


def finish(name, source, colour, metal, roughness):
    # Keep the original material's grain normal, with a linear reflectance for the new finish.
    material = bpy.data.materials.get(name) or bpy.data.materials[source].copy()
    material.name = name
    inputs = material.node_tree.nodes['Principled BSDF'].inputs
    for link in list(inputs['Base Color'].links):
        material.node_tree.links.remove(link)
    inputs['Base Color'].default_value = (*colour, 1)
    inputs['Metallic'].default_value = metal
    inputs['Roughness'].default_value = roughness
    return material


def made_of(name, source, colour, roughness, fabric, creased=False):
    return coloured(finish(name, source, colour, 0, roughness), colour, fabric, creased)


def hammered_finish(material):
    """A tile of hammered facets, fine scoring and irregular tarnish for the steel's glTF ORM map."""
    import numpy as np
    name = 'Hammered steel ORM'
    tree = material.node_tree
    if tree.nodes.get(name):
        return
    rng = np.random.default_rng(1836)
    n = 512
    y, x = np.mgrid[0:n, 0:n]
    # Periodic value noise, sampled in the surface UVs at several scales.

    def mottling(count):
        values = rng.normal(size=(count, count))
        u = x * count / n
        v = y * count / n
        i = u.astype(int)
        j = v.astype(int)
        right = (i + 1) % count
        above = (j + 1) % count
        s = u - i
        t = v - j
        return ((1-s)*values[j, i] + s*values[j, right])*(1-t) + ((1-s)*values[above, i] + s*values[above, right])*t

    patina = .6*mottling(8) + .55*mottling(27) + .48*mottling(87) + .35*mottling(150)
    rough = .42 + .094*patina + rng.normal(0, .03, size=(n, n))
    for _ in range(220):
        u, v = rng.uniform(0, n, 2)
        a = rng.uniform(0, tau)
        length = np.arange(rng.integers(7, 62))
        rough[(v + length*sin(a)).astype(int) % n, (u + length*cos(a)).astype(int) % n] -= .19
    pixels = np.ones((n, n, 4), dtype=np.float32)
    pixels[:, :, 1] = np.clip(rough, .18, .74)
    pixels[:, :, 2] = np.clip(.76 - .12*patina, .32, .95)
    tile = bpy.data.images.new(name, width=n, height=n)
    tile.colorspace_settings.name = 'Non-Color'
    tile.pixels.foreach_set(pixels.ravel())
    tile.pack()
    texture = tree.nodes.new('ShaderNodeTexImage')
    texture.name = name
    texture.image = tile
    separate = tree.nodes.new('ShaderNodeSeparateColor')
    tree.links.new(texture.outputs['Color'], separate.inputs[0])
    inputs = tree.nodes['Principled BSDF'].inputs
    tree.links.new(separate.outputs['Green'], inputs['Roughness'])
    tree.links.new(separate.outputs['Blue'], inputs['Metallic'])


class Pattern:
    """Batch pieces by material and clothing switch. A row of points shares its skin weights
    with its binding and studs, including across the bend at a joint."""
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.weights = []
        self.uvs = []

    def surface(self, rows, *, closed=False, reverse=False):
        start = len(self.vertices)
        count = len(rows[0])
        # Unroll each part along its middle section to keep the grain even on the arms.
        middle = rows[len(rows)//2]
        u = [0]
        for i in range(count):
            u.append(u[-1] + (middle[(i+1) % count][0] - middle[i][0]).length / 300)
        v = 0
        for k, row in enumerate(rows):
            for point, weights in row:
                self.vertices.append(point * .001)
                self.weights.append(weights)
            if k == 0:
                continue
            prev = v
            v += (row[count//2][0] - rows[k-1][count//2][0]).length / 300
            for i in range(count if closed else count - 1):
                a = start + (k - 1) * count + i
                b = start + (k - 1) * count + (i + 1) % count
                face = (a, b, b + count, a + count)
                self.faces.append(face[::-1] if reverse else face)
                coords = [(u[i], prev), (u[i+1], prev), (u[i+1], v), (u[i], v)]
                self.uvs.extend(coords[::-1] if reverse else coords)

    def welt(self, line, radius, *, closed=False):
        rows = []
        for i, (p, weights) in enumerate(line):
            before = line[i - 1][0] if closed or i else p
            after = line[(i + 1) % len(line)][0] if closed or i + 1 < len(line) else p
            axis = (after - before).normalized()
            if i == 0:
                u = axis.orthogonal().normalized()
            else:
                u = (u - axis * u.dot(axis)).normalized()
            v = axis.cross(u)
            rows.append([(p + radius * (cos(a) * u + sin(a) * v), weights) for a in angles(6)])
        self.surface(rows + rows[:1] if closed else rows, closed=True)

    def stud(self, centre, radius=5):
        p, weights = centre
        self.surface([[(p + radius * Vector((cos(a) * cos(b), sin(a) * cos(b), sin(b))), weights)
                       for a in angles(8)] for b in (-1.46, -.7, 0, .7, 1.46)], closed=True)

    def sew(self, name, rig, material):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        obj.parent = rig
        obj.modifiers.new('Deform', 'ARMATURE').object = rig
        data.materials.append(material)
        for bone in sorted(set().union(*self.weights)):
            group = obj.vertex_groups.new(name=bone)
            for i, weights in enumerate(self.weights):
                if weights.get(bone, 0) > 0:
                    group.add([i], weights[bone], 'REPLACE')
        uv = data.uv_layers.new(name='UVMap')
        for face in data.polygons:
            face.use_smooth = True
        for loop, coords in zip(uv.data, self.uvs):
            loop.uv = coords
        return obj


def angles(count):
    return [tau * i / count for i in range(count)]


def spine(z):
    if z < 1170:
        return blend('pelvis', 'spine_01', (z - 1070) / 100)
    if z < 1230:
        return blend('spine_01', 'spine_02', (z - 1170) / 60)
    return blend('spine_02', 'spine_03', (z - 1230) / 90)


# Rest-frame sections fitted to the jacket. Height, half-width, front and rear
# extents and centre ridge. Below the ribs the overlapping plates supply the ease.
CHEST = [
    (1095, 185, -169, 98, 0), (1140, 178, -168, 81, 1), (1190, 172, -165, 82, 2),
    (1230, 169, -169, 90, 3), (1270, 177, -174, 102, 4), (1310, 191, -179, 113, 5),
    (1380, 222, -197, 130, 7), (1430, 227, -192, 135, 6), (1480, 224, -181, 140, 4),
    (1530, 208, -153, 126, 2), (1570, 187, -129, 109, 0), (1600, 143, -110, 82, 0),
    (1620, 98, -100, 65, 0),
]


def breast(a, z, lift=0):
    # Round out the ribs, crease the breastbone and cut back the armholes.
    for lo, hi in zip(CHEST, CHEST[1:]):
        if z <= hi[0]:
            break
    f = (z - lo[0]) / (hi[0] - lo[0])
    width, front, rear, keel = [x + (y - x) * f for x, y in zip(lo[1:], hi[1:])]
    c = cos(a)
    s = sin(a)
    x = (width + lift) * s
    # Broaden over the shoulder blades without pushing the centre of the plate out.
    curve = .23 + .14 * min(1, max(0, (z - 1300) / 110))
    y = (front + rear) / 2 - ((rear - front) / 2 + lift) * c * (1 + curve * s * s)
    y -= keel * max(0, 1 - abs(s) * 4) * max(0, c)
    return Vector((x, y, z)), spine(z)


def cuirass(plate, brass, dark, hide):
    # The rolled upper edge dips under each arm. A pointed plackart laps over the chest.
    ring = angles(64)
    rows = []
    for t in (0, .13, .26, .38, .5, .6, .7, .8, .88, .95, .985, 1):
        row = []
        for a in ring:
            top = 1590 + 23 * sin(a)**2 - 240 * sin(a)**12
            z = 1210 + t * (top - 1210)
            row.append(breast(a, z, 3 if t == .985 else 0))
        rows.append(row)
    plate.surface(rows, closed=True)
    brass.welt(rows[-1], 4, closed=True)
    for i in range(2, 64, 4):
        brass.stud(rows[-3][i], 4)

    def arch(a):
        return 12 * cos(2*a)

    def peak(a):
        return 64 * (1 - abs(sin(a)))**2

    for z, point, raise_by, crest in [(1095, 87, 8, arch), (1150, 90, 6, arch), (1200, 119, 4, peak)]:
        rows = []
        for t, lip in [(0, 0), (.4, 0), (.9, 1), (1, 3)]:
            rows.append([breast(a, z + t * (point + crest(a)), raise_by + lip) for a in ring])
        plate.surface(rows, closed=True)
        dark.welt(rows[-1], 3.5, closed=True)
        brass.welt([(p + Vector((sin(a), -cos(a), 0)) * 3, w) for (p, w), a in zip(rows[-1], ring)], 2, closed=True)
        for i in range(0, 64, 8):
            brass.stud(rows[-2][i])
    # A leather suspension strap travels over the shoulder on both faces.
    for back in (False, True):
        rows = []
        for z in range(1120, 1601, 10):
            row = []
            for offset in (-19, -16, 0, 16, 19):
                a = .85 - (z - 1120) * .00325 + offset / 165
                lift = max(6, 17 - max(0, z - 1380) * .22)
                row.append(breast(pi - a if back else a, z, lift + (2 if abs(offset) < 19 else 0)))
            rows.append(row)
        hide.surface(rows, reverse=back)
        for i in (0, -1):
            dark.welt([row[i] for row in rows], 2.5)
        for k in (5, 6, 37, 41):
            brass.welt(rows[k], 3)
        for k in (9, 12, 15, 34, 44):
            brass.stud(rows[k][2])
        for i in (0, -1):
            brass.welt([row[i] for row in rows[37:42]], 3)


def collar(wool):
    # Folds of a padded neck wrap, low at the chin and gathered over one shoulder.
    rows = []
    for z, rx, ry, drop in [(1540, 125, 124, 37), (1576, 161, 149, 46), (1603, 157, 142, 41),
                            (1614, 139, 119, 23), (1618, 151, 123, 20), (1635, 135, 113, 10),
                            (1630, 116, 107, 7), (1644, 119, 103, 8), (1650, 101, 93, 8), (1620, 71, 70, 3)]:
        row = []
        for a in angles(48):
            fold = sin(5*a + z*.04) * 3 + sin(9*a) * 2
            p = Vector(((rx + fold) * sin(a), -24 - (ry + fold) * cos(a), z - drop * (.62 * cos(a + .32) + .38) + fold))
            row.append((p, blend('spine_03', 'neck_01', (z - 1595) / 90)))
        rows.append(row)
    wool.surface(rows, closed=True)


def belt(a, h, lift=0):
    z = 1110 + h - 13 * sin(a + .4)
    return breast(a, z, 19 + lift)


def waist(hide, brass, dark):
    rows = [[belt(a, h, lift) for a in angles(64)] for h, lift in [(-33, -18), (-31, 0), (0, 2), (31, 0), (33, -24)]]
    hide.surface(rows, closed=True)
    for row in [rows[1], rows[-2]]:
        dark.welt(row, 3.5, closed=True)
    for i in range(6, 61, 4):
        brass.stud(rows[2][i], 5)
    for a in (-.85, .85, -1.7, 1.7, 2.31, -2.31):
        keeper = [[belt(a + da, h, lift) for da in (-.065, 0, .065)]
                  for h, lift in [(-34, -6), (-33, 6), (0, 9), (33, 6), (34, -6)]]
        dark.surface(keeper)
        brass.stud(keeper[2][1])
    corners = [belt(a, h, 10) for a, h in [(-.21, -25), (.21, -25), (.21, 25), (-.21, 25)]]
    brass.welt(corners, 6, closed=True)
    brass.welt([belt(a, 0, 9) for a in (-.21, .0, .235)], 4)
    brass.stud(belt(-.21, 0, 10), 8)


def skirt(sign, side, t, a, lift=None):
    """A point of a skirt's half and its weights: `t` down from the belt to mid-thigh, `a` from the front round to the back."""
    b = .008 + a * (pi - .016)
    # Follow the seat at hip height, then tuck under it as the skirt splits.
    # A direct flare from the belt to the hem leaves a hollow over the thighs.
    x = sin(b)
    y = cos(b)
    top = Vector((193*x, -36 - 143*y*(1 + .24*x*x), 1105))
    hip = Vector((208*x, -19 - 148*y*(1 + .33*x*x), 1000))
    angle = 1.54*b - .85
    bottom = Vector((110 + 132*sin(angle), -44 - 134*cos(angle),
                     724 + 62*x*x + 17*y + 26*abs(y)**12))
    if t < .33:
        p = top.lerp(hip, t/.33)
    else:
        p = hip.lerp(bottom, (t - .33)/.67)
    # Give the front of each thigh clearance as the knee comes up.
    p.y -= 28 * t * (1-t) * max(0, y)
    p.x += 32 * max(0, t - .5) * abs(y)**6
    if lift is None:
        lift = (2 + 4*t) * sin(19*b + t) + 2*sin(8*b - 2*t)
    p += Vector((x, -y, 0)) * (lift + 9*sin(t*pi))
    p.x *= sign
    return p, blend('pelvis', 'thigh_' + side, min(1, max(0, t - .16) * 1.55))


def skirts(sign, side, wool, binding, plate, brass, dark, hide):
    # Separate skirts for riding. The upper hem hangs from the belt, the lower wraps each thigh.
    hem = partial(skirt, sign, side)
    rows = [[hem(t/10, i/48) for i in range(49)] for t in range(10, -1, -1)]
    wool.surface(rows, reverse=sign < 0)
    # A gusset closes each split above the crotch. Below it each leg swings freely.
    if sign > 0:
        for edge in (0, 1):
            gusset = []
            for t in (.58, .45, .3, .15, 0):
                p, w = hem(t, edge)
                gusset.append([(Vector((x*p.x, p.y, p.z)), weights) for x, weights in
                               [(-1, blend('pelvis', 'thigh_r', w['thigh_l'])), (0, {'pelvis': 1}), (1, w)]])
            wool.surface(gusset, reverse=edge == 1)
    binding.welt(rows[0], 4)
    for i in (0, -1):
        binding.welt([row[i] for row in rows], 4)
    for start, end in ((.092, .41), (.59, .908)):
        for k in range(3):
            rows = []
            for u, lip in [(1, 4), (.96, 7), (.84, 4), (.4, 0), (0, -2)]:
                row = []
                for i in range(17):
                    f = i/16
                    a = start + (end - start) * f
                    t = .116 + .16*k + .22*u - (.035 + .017*k) * u * (2*f - 1)**4
                    row.append(hem(t, a, 13 - k*2 + lip))
                rows.append(row)
            plate.surface(rows, reverse=sign < 0)
            (brass if k == 2 else dark).welt(rows[0], 3)
            for i in (1, -2):
                brass.stud(rows[2][i])
        for a in (start+.065, end-.065):
            rows = [[hem(t, a+da, lift) for da in (-.021, 0, .021)]
                    for t, lift in [(.22, 15), (.18, 18), (.12, 17), (.09, 13)]]
            for h, lift in [(-25, 8), (-9, 8), (0, 0)]:
                rows.append([belt(sign*(a + da)*pi, h, lift) for da in (-.021, 0, .021)])
            hide.surface(rows, reverse=sign < 0)
            brass.stud(rows[1][1], 6)
            brass.stud(rows[-2][1], 4)


def arms(rig, sign, side, plate, brass, dark, hide):
    joint = lambda name: rig.data.bones[name + '_' + side].head_local * 1000
    shoulder = joint('upperarm')
    elbow = joint('lowerarm')
    down = (elbow - shoulder).normalized()
    out = Vector((-sign * down.z, 0, sign * down.x)).normalized()
    back = out.cross(down) * sign
    # A domed shoulder, its crown carried by the clavicle, its skirt pulled by the arm.
    def cap(t, r, depth, span):
        row = []
        for i in range(33):
            a = span * (i/16 - 1)
            h = t - 19 * (i/16 - 1)**4
            p = shoulder + down*h + out*(r*cos(a) + 7) + back*(depth*sin(a))
            row.append((p, blend('clavicle_' + side, 'upperarm_swing_' + side, (t+91)/183)))
        return row
    for k, profile in enumerate([
        [(78, 92, 104, 1.97), (73, 96, 107, 1.97), (51, 99, 115, 1.93), (20, 99, 124, 1.90),
         (-17, 94, 128, 1.83), (-47, 85, 124, 1.78), (-75, 62, 115, 1.73), (-95, 38, 102, 1.64),
         (-106, 4, 88, 1.53), (-106, -30, 72, 1.45)],
        [(126, 87, 99, 2.12), (121, 91, 103, 2.12), (91, 91, 104, 2.06), (55, 88, 104, 1.91)],
        [(172, 79, 90, 2.28), (167, 83, 94, 2.28), (137, 82, 94, 2.19), (101, 79, 91, 2.05)]
    ]):
        rows = [cap(*section) for section in profile]
        plate.surface(rows, reverse=sign < 0)
        dark.welt(rows[0], 5)
        brass.welt(rows[1], 3)
        for i in (0, -1):
            dark.welt([row[i] for row in rows], 4)
        for i in (2, 9, 16, 23, 30):
            brass.stud(rows[2][i], 5 if k == 0 else 4)
    # The padded upper sleeve takes up the space under the last shoulder lame.
    rows = []
    for t, r in [(206, 76), (202, 82), (191, 82), (188, 80), (179, 83), (161, 84), (145, 82)]:
        rows.append([(shoulder + down*t + out*(r*cos(a) - 4) + back*r*sin(a),
                      {'upperarm_swing_' + side: 1}) for a in angles(32)])
    hide.surface(rows, closed=True, reverse=sign < 0)
    dark.welt(rows[1], 3, closed=True)
    down = (joint('hand') - elbow).normalized()
    out = Vector((-sign * down.z, 0, sign * down.x)).normalized()
    back = out.cross(down) * sign

    def cuff(t, radius, peak=0):
        return [(elbow + down*(t - peak * cos(a)) + radius*(out*cos(a) + back*sin(a)),
                 {'lowerarm_' + side: 1}) for a in angles(32)]
    # Close at the wrist, which is 30 mm at its widest: a cuff much wider has the hand stand in it like a stick in a bucket.
    steel = [(247, 38), (243, 42), (231, 45), (187, 54), (126, 67), (92, 75)]
    rows = [*(cuff(*section) for section in steel), cuff(77, 78, 27), cuff(73, 75, 27)]
    plate.surface(rows, closed=True, reverse=sign < 0)

    def girth(t):
        (t1, r1), (t0, r0) = next((low, high) for high, low in zip(steel, steel[1:]) if low[0] <= t)
        return r1 + (r0 - r1) * (t - t1) / (t0 - t1)
    for row in (rows[1], rows[-2]):
        brass.welt(row, 3, closed=True)
    hide.surface([cuff(98, 65), cuff(74, 75, 27), cuff(69, 70, 27), cuff(72, 58, 27)], closed=True, reverse=sign < 0)
    hide.surface([cuff(259, 32), cuff(252, 36), cuff(240, 38), cuff(211, 45)], closed=True, reverse=sign < 0)
    for t in (214, 106):
        rows = [cuff(t + 9, girth(t + 9) + 4), cuff(t, girth(t) + 5), cuff(t - 9, girth(t - 9) + 4)]
        hide.surface(rows, closed=True, reverse=sign < 0)
        for i in (-3, 0, 3):
            brass.stud(rows[1][i], 4)


def legs(sign, side, plate, brass, dark, hide):
    def shin(z, rx, ry, cy, span):
        row = []
        for i in range(25):
            a = span * (i/12 - 1)
            x = 161 + (545 - z) * .088 + rx * sin(a)
            y = cy - ry * cos(a) - 9 * max(0, 1 - abs(a)*2)
            p = Vector((sign*x, y, z - 12*cos(2*a)))
            row.append((p, blend('calf_' + side, 'thigh_' + side, (z - 505) / 84)))
        return row
    for profile in [
        [(357, 94, 98, 0, 1.60), (369, 94, 99, 0, 1.66), (394, 86, 89, 0, 1.76),
         (451, 84, 89, -4, 1.71), (493, 80, 87, -11, 1.64), (524, 77, 84, -14, 1.54)],
        [(487, 81, 93, -13, 1.58), (498, 87, 96, -13, 1.72), (535, 94, 104, -17, 1.92),
         (560, 96, 105, -20, 1.95), (592, 92, 96, -26, 1.79), (613, 85, 90, -29, 1.6)]
    ]:
        rows = [shin(*section) for section in profile]
        plate.surface(rows, reverse=sign < 0)
        for row in (rows[0], rows[-1]):
            brass.welt(row, 3)
        for i in (0, -1):
            dark.welt([row[i] for row in rows], 4)
            brass.stud(rows[2][i], 7)
    # Fasten the straps behind the guards.
    for z, x, cy, rx, ry in [(422, 183, 3, 81, 83), (550, 158, -20, 83, 87)]:
        rows = []
        for h, offset in [(-14, -5), (-12, 1), (11, 1), (13, -5)]:
            row = []
            for j in range(21):
                a = 1.36 + (tau - 2*1.36) * j/20
                p = Vector((sign*(x + (rx+offset)*sin(a)), cy - (ry+offset)*cos(a), z + h))
                row.append((p, blend('calf_' + side, 'thigh_' + side, (z - 505) / 84)))
            rows.append(row)
        hide.surface(rows, reverse=sign < 0)
        for i in (3, -4):
            brass.stud(rows[2][i], 4)


def boots(sign, side, leather, sole, brass, shaft):
    # The shaft follows the slope of the shin. Keep the original footprint and skinning.
    boot = bpy.data.objects['boots__' + side]
    cuff = bpy.data.objects['boots__cuff_' + side]
    for obj in (boot, cuff):
        rim = [v for v in obj.data.vertices if v.co.z > .34]
        shift = sign * .189 - sum(v.co.x for v in rim) / len(rim)
        for v in rim:
            v.co.x += shift
    foot = {'foot_' + side: 1}

    def perimeter(h, extra):
        row = []
        for v in boot.data.vertices[32:64]:
            p = v.co * 1000
            p.z = h
            p += (p - Vector((sign*211, -70, h))).normalized() * extra
            row.append((p, foot))
        return row
    rows = [perimeter(h, extra) for h, extra in [(15, 0), (18, 3), (34, 4), (39, 2), (42, 0)]]
    sole.surface(rows, closed=True)
    leather.welt(rows[-2], 2, closed=True)
    # Creased leather above the ankle, turning in under each strap.
    rows = []
    for h, r in [(167, 65), (189, 72), (198, 76), (205, 72), (213, 75), (227, 71),
                 (243, 76), (269, 80), (288, 81), (306, 77)]:
        row = []
        for a in angles(32):
            fold = 6*sin(3*a + h*.03) + 5*cos(a)
            p = Vector((sign*(222 - h*.079) + r*sin(a), min(1, (h-220)*.16) - r*cos(a), h + fold))
            row.append((p, {'calf_' + side: 1}))
        rows.append(row)
    shaft.surface(rows, closed=True)
    for h, cx, radius, cy in [(172, 210, 71, -11), (308, 197, 84, 2)]:
        rows = []
        for dz, dr in [(-13, -5), (-11, 2), (10, 3), (13, -4)]:
            rows.append([(Vector((sign*cx + (radius+dr)*sin(a), cy - (radius+dr-cy)*cos(a), h+dz)),
                          {'calf_' + side: 1}) for a in angles(32)])
        leather.surface(rows, closed=True)
        for i in (5, 8, 11):
            brass.stud(rows[2][i*sign], 4)


def dress(rig):
    fit_toes(rig)
    for obj in list(bpy.data.objects):
        if obj.name.startswith(('plate__', 'boots__welt_', 'coat__', 'belt__welt_')):
            bpy.data.objects.remove(obj, do_unlink=True)
    steel = finish('Tempered plate', 'Blackened steel', (.225, .227, .22), .74, .42)
    hammered_finish(steel)
    gold = finish('Gilt bronze', 'Aged brass', (.54, .29, .087), .74, .33)
    edging = finish('Blued edges', 'Blackened steel', (.066, .059, .052), .5, .47)
    leather = made_of('Oiled oxhide', 'Worn saddle leather', (.115, .037, .013), .51, 'fabric_leather_02', creased=True)
    red = made_of('Madder wool', 'Woven charcoal linen', (.156, .014, .012), .84, 'hessian_230')
    linen = made_of('Padded linen', 'Woven charcoal linen', (.066, .042, .03), .82, 'hessian_230')
    twill = finish('Twill', 'Wool trousers', (.051, .041, .037), 0, .85)
    boot = made_of('Waxed boots', 'Worn saddle leather', (.067, .030, .016), .58, 'fabric_leather_02', creased=True)
    for obj in bpy.data.objects:
        if obj.name.startswith('jacket__'):
            obj.data.materials[0] = linen
            tile(obj, 360)
        elif obj.name == 'trousers__cloth':
            obj.data.materials[0] = twill
        elif obj.name.startswith('boots__'):
            obj.data.materials[0] = boot

    plate, brass, dark, hide = (Pattern() for _ in range(4))
    wool, binding, fittings, backing, girdle = (Pattern() for _ in range(5))
    straps, sole, studs, shaft = (Pattern() for _ in range(4))
    collar(wool)
    cuirass(plate, brass, dark, hide)
    waist(girdle, fittings, backing)
    for sign, side in [(1, 'l'), (-1, 'r')]:
        skirts(sign, side, wool, binding, plate, brass, dark, hide)
        arms(rig, sign, side, plate, brass, dark, hide)
        legs(sign, side, plate, brass, dark, hide)
        boots(sign, side, straps, sole, studs, shaft)
    for name, pattern, material in [
        ('plate__steel', plate, steel), ('plate__trim', brass, gold),
        ('plate__edges', dark, edging), ('plate__harness', hide, leather),
        ('belt__welt_buckle', fittings, gold), ('belt__welt_edges', backing, edging),
        ('coat__wool', wool, red), ('coat__binding', binding, leather), ('belt__welt_strap', girdle, leather),
        ('boots__welt_shaft', shaft, boot),
        ('boots__welt_straps', straps, leather), ('boots__welt_sole', sole, edging), ('boots__welt_studs', studs, gold)
    ]:
        pattern.sew(name, rig, material)


if __name__ == '__main__':
    refit(dress)

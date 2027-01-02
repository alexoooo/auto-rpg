"""The haircuts, from MakeHuman's CC0 system assets, each fitted to the head of both bodies.
Run on the saved masters to fit them again; it leaves everything else in them alone. It reads the assets that rebuild.ps1
downloads to .tools/mpfb/assets.

A haircut's file ties each of its corners to three of the body's (`.mhclo`), so it fits any body of MakeHuman's own corners:
the master keeps that body whole as `base__anatomy`. It takes its skin weights from the same three.
"""
import sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'art')]
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from cloth import refit

ASSETS = Path(__file__).resolve().parents[3] / '.tools/mpfb/assets/hair'
# Each haircut's garment in characters.json, and the asset it is. The Rogue's ponytail is not among them: it is tied to corners
# that only build.py's body has, and is fitted there.
CUTS = {'short-hair': 'short02', 'tousled-hair': 'short01', 'slicked-hair': 'short04', 'swept-hair': 'short03'}
# The haircuts fitted to each body.
FITS = {'man': ('short-hair', 'tousled-hair', 'slicked-hair'), 'woman': ('short-hair', 'tousled-hair', 'slicked-hair', 'swept-hair')}
# How far over the scalp hair is lifted where the scalp shows through it, how deep under it is looked for, m, and how often.
CLEAR, DEEP, ROUNDS = .0015, .012, 8


def corners(source):
    """What ties each corner to the body: three of the body's corners, their shares and its offset; and the offsets' scales."""
    ties, scales = [], {}
    for line in source.read_text(encoding='utf-8').splitlines():
        words = line.split('#')[0].split()
        if words and words[0] in ('x_scale', 'y_scale', 'z_scale'):
            scales[words[0][0]] = (int(words[1]), int(words[2]), float(words[3]))
        elif len(words) == 9 and words[0].isdigit():
            ties.append((tuple(map(int, words[:3])), tuple(map(float, words[3:6])), tuple(map(float, words[6:]))))
    return ties, scales


def surface(source):
    """The faces of an .obj, as the numbers of their corners, and each face corner's place in the picture."""
    places, faces, picture = [], [], []
    for line in source.read_text(encoding='utf-8').splitlines():
        words = line.split()
        if words and words[0] == 'vt':
            places.append((float(words[1]), float(words[2])))
        elif words and words[0] == 'f':
            pairs = [[int(n) - 1 for n in word.split('/')[:2]] for word in words[1:]]
            faces.append([corner for corner, _ in pairs])
            picture.extend(places[place] for _, place in pairs)
    return faces, picture


def material(asset, picture):
    """The haircut's material: one the master has, else a copy of its other hair's with this picture."""
    name = f'Human.{asset}'
    found = bpy.data.materials.get(name)
    if found:
        return found
    pattern = next(bpy.data.materials[f'Human.{one}'] for one in ('short02', 'ponytail01') if f'Human.{one}' in bpy.data.materials)
    made = pattern.copy()
    made.name = name
    image = bpy.data.images.load(str(picture))
    image.pack()
    for node in made.node_tree.nodes:
        if node.type == 'TEX_IMAGE':
            node.image = image
    return made


def clear(points, faces, body):
    """Lifts the hair at `points` wherever it lies under the scalp: it was made for a head of another shape."""
    scalp = body.vertex_groups['scalp'].index
    hairy = {v.index for v in body.data.vertices if any(group.group == scalp for group in v.groups)}
    spots = [(body.data.vertices[i].co, body.data.vertices[i].normal) for i in hairy]
    spots += [(face.center, face.normal) for face in body.data.polygons if hairy.issuperset(face.vertices)]
    for _ in range(ROUNDS):
        hair = BVHTree.FromPolygons(points, faces)
        lifts = {}
        for spot, out in spots:
            _, _, face, depth = hair.ray_cast(spot + out * CLEAR, -out, DEEP)
            if face is None:
                continue
            for corner in faces[face]:
                lift = out * (depth + .0002)
                if lift.length > lifts.get(corner, Vector()).length:
                    lifts[corner] = lift
        for corner, lift in lifts.items():
            points[corner] = points[corner] + lift
        if not lifts:
            return


def fit(garment, rig):
    asset = CUTS[garment]
    folder = ASSETS / asset
    body = bpy.data.objects['base__anatomy']
    skin = body.data.vertices
    bones = {group.index: group.name for group in body.vertex_groups if group.name in rig.data.bones}
    ties, scales = corners(folder / f'{asset}.mhclo')
    faces, picture = surface(folder / f'{asset}.obj')
    # MakeHuman's y is up and its z ahead; Blender's z is up and its y behind.
    axis = {'x': 0, 'y': 2, 'z': 1}
    size = {way: abs(skin[a].co[axis[way]] - skin[b].co[axis[way]]) / whole for way, (a, b, whole) in scales.items()}
    points, held = [], []
    for three, shares, (x, y, z) in ties:
        points.append(sum((skin[i].co * share for i, share in zip(three, shares)), Vector())
                      + Vector((x * size['x'], -z * size['z'], y * size['y'])))
        weights = {}
        for i, share in zip(three, shares):
            for group in skin[i].groups:
                if group.group in bones:
                    bone = bones[group.group]
                    weights[bone] = weights.get(bone, 0) + group.weight * max(share, 0)
        total = sum(weights.values())
        held.append({bone: weight / total for bone, weight in weights.items()})
    clear(points, faces, body)
    data = bpy.data.meshes.new(f'{garment}__hair')
    data.from_pydata(points, [], faces)
    data.materials.append(material(asset, next(folder.glob('*diffuse*.png'))))
    data.uv_layers.new(name='UVMap')
    data.uv_layers[0].data.foreach_set('uv', [n for place in picture for n in place])
    data.polygons.foreach_set('use_smooth', [True] * len(faces))
    obj = bpy.data.objects.new(data.name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = rig
    obj.modifiers.new('Deform', 'ARMATURE').object = rig
    for bone in {bone for weights in held for bone in weights}:
        group = obj.vertex_groups.new(name=bone)
        for i, weights in enumerate(held):
            if weights.get(bone, 0) > 0:
                group.add([i], weights[bone], 'REPLACE')
    return obj


def dress(rig, kind):
    for obj in list(bpy.data.objects):
        if obj.name.split('__')[0] in CUTS:
            bpy.data.objects.remove(obj, do_unlink=True)
    for garment in FITS[kind]:
        fit(garment, rig)


if __name__ == '__main__':
    for kind in FITS:
        refit(lambda rig, kind=kind: dress(rig, kind), kind)

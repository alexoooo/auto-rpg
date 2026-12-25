"""The whole ring lit by its fires, for Cycles: an eighth of the room, its mirror image and their turns about the centre."""
import math
import bmesh
import bpy
import numpy as np
from mathutils import Matrix
from materials import plain, room_materials
from room import POST, octant

FLAME = {'y': 2.32, 'radius': .3, 'colour': (1, .56, .27)}


def cycles(samples):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 4
    scene.cycles.sample_clamp_indirect = 4
    preferences = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'NONE'):
        try:
            preferences.compute_device_type = kind
        except TypeError:
            continue
        preferences.get_devices()
        if any(device.type == kind for device in preferences.devices):
            break
    for device in preferences.devices:
        device.use = device.type != 'CPU'
    scene.cycles.device = 'CPU' if preferences.compute_device_type == 'NONE' else 'GPU'
    return scene


def cloth_map(o, span):
    """The banner's own map: across the cloth and down it, from 0 to 1."""
    a = math.radians(span['turn'])
    layer = o.data.uv_layers.new(name='cloth')
    v = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    uv = np.stack([(v[:, 0] * math.cos(a) - v[:, 1] * math.sin(a)) / span['width'] + .5,
                   (span['top'] - v[:, 2]) / (span['top'] - span['foot'])], axis=1)
    loops = np.empty(len(o.data.loops), dtype=np.int64)
    o.data.loops.foreach_get('vertex_index', loops)
    layer.data.foreach_set('uv', uv[loops].astype(np.float32).ravel())


def light(name, kind, place, energy, colour, **settings):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = energy, colour
    for key, value in settings.items():
        setattr(data, key, value)
    o = bpy.data.objects.new(name, data)
    o.location = place
    bpy.context.collection.objects.link(o)
    return o


def cut(o, degrees):
    """Cuts away what of `o` lies past the plane the eighth is mirrored at."""
    a = math.radians(degrees)
    past = (-math.cos(a), math.sin(a), 0) if degrees == 0 else (math.cos(a), -math.sin(a), 0)
    made = bmesh.new()
    made.from_mesh(o.data)
    bmesh.ops.bisect_plane(made, geom=[*made.verts, *made.edges, *made.faces], plane_co=(0, 0, 0), plane_no=past, clear_outer=True)
    made.to_mesh(o.data)
    made.free()


def ring(objects, brazier):
    """The seven other eighths, as copies that share their meshes, and a brazier at every fire."""
    for k in range(4):
        turn = Matrix.Rotation(-math.radians(90 * k), 4, 'Z')
        for mirrored in (False, True):
            if k == 0 and not mirrored:
                continue
            for o in objects:
                copy = bpy.data.objects.new(f'{o.name}.copy', o.data)
                copy.matrix_world = turn @ (Matrix.Scale(-1, 4, (1, 0, 0)) if mirrored else Matrix.Identity(4))
                bpy.context.collection.objects.link(copy)
    for k in range(1, 8):
        copy = bpy.data.objects.new(f'brazier.{k}', brazier.data)
        copy.matrix_world = Matrix.Rotation(-math.radians(45 * k), 4, 'Z')
        bpy.context.collection.objects.link(copy)


def lit_room(fire=560, spill=34, key=420, fill=.02):
    """Builds the room and its light; returns the pieces of the eighth that is kept, by name."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials = room_materials()
    pieces, span = octant()
    made = {piece.name: piece.build(materials) for piece in pieces}
    cloth_map(made['arcade.2'], span)
    for name, degrees in [('wall.0', 0), ('arcade.0', 0), ('wall.3', 45), ('arcade.3', 45)]:
        cut(made[name], degrees)
    ring([o for name, o in made.items() if name != 'brazier'], made['brazier'])
    for k in range(8):
        a = math.radians(45 * k)
        light(f'fire.{k}', 'POINT', (POST['ring'] * math.sin(a), POST['ring'] * math.cos(a), FLAME['y']), fire, FLAME['colour'],
              shadow_soft_size=FLAME['radius'])
        # What the flame throws down past the bowl's rim, and the floor back up.
        light(f'spill.{k}', 'POINT', (11.3 * math.sin(a), 11.3 * math.cos(a), .75), spill, FLAME['colour'], shadow_soft_size=.5)
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=13.1, fill_type='NGON')
    floor = bpy.context.object
    floor.name = 'floor.stand-in'
    floor.data.materials.append(plain('floor.stand-in', (.05, .048, .046), 0, .4))
    if key:
        light('key', 'AREA', (0, 0, 12), key, (1, .88, .74), shape='DISK', size=9)
    world = bpy.data.worlds.new('dark')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (1, .9, .85, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = fill
    bpy.context.scene.world = world
    return made

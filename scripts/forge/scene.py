"""The whole ring lit by its fires, for Cycles: an eighth of the room, stood round the ring as the game stands it."""
import math
import bpy
import numpy as np
from mathutils import Matrix
from materials import plain, room_materials
from room import POST, octant

FLAME = {'y': 2.15, 'radius': .3, 'colour': (1, .44, .16)}
# The light that is no fire's: pale, so that the stone is grey where no flame reaches it.
PALE = (1, .88, .76)
# What stands at every fire.
STANDING = ('brazier', 'coals')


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


def ring(made):
    """The rest of the ring, as copies that share their meshes, and a brazier at every fire."""
    for k in range(4):
        turn = Matrix.Rotation(-math.radians(90 * k), 4, 'Z')
        for name, o in made.items():
            for mirrored in (False, True):
                # What stands behind a fire is whole, and has no mirror image.
                if name in STANDING or (mirrored and name[-1] in '03') or (k == 0 and not mirrored):
                    continue
                copy = bpy.data.objects.new(f'{name}.copy', o.data)
                copy.matrix_world = turn @ (Matrix.Scale(-1, 4, (1, 0, 0)) if mirrored else Matrix.Identity(4))
                bpy.context.collection.objects.link(copy)
    for k in range(1, 8):
        for name in STANDING:
            copy = bpy.data.objects.new(f'{name}.{k}', made[name].data)
            copy.matrix_world = Matrix.Rotation(-math.radians(45 * k), 4, 'Z')
            bpy.context.collection.objects.link(copy)


def lit_room(fire=60, spill=150, rake=165, key=190, fill=.06):
    """Builds the room and its light; returns the pieces of the eighth that is kept, by name."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    pieces, span = octant()
    materials = room_materials(span)
    made = {piece.name: piece.build(materials) for piece in pieces}
    cloth_map(made['arcade.2'], span)
    ring(made)
    for k in range(8):
        a = math.radians(45 * k)
        light(f'fire.{k}', 'POINT', (POST['ring'] * math.sin(a), POST['ring'] * math.cos(a), FLAME['y']), fire, FLAME['colour'],
              shadow_soft_size=FLAME['radius'])
        # High over the ring's edge, a light that falls along the walls and finds every ledge and broken corner.
        light(f'rake.{k}', 'POINT', (12.2 * math.sin(a), 12.2 * math.cos(a), 7.4), rake, PALE, shadow_soft_size=.12, specular_factor=0)
        b = a + math.pi / 8
        light(f'rake.{k}.between', 'POINT', (12.2 * math.sin(b), 12.2 * math.cos(b), 7.4), rake * .8, PALE, shadow_soft_size=.12, specular_factor=0)
        # The flame leans and leaps past the bowl's rim, and lights its own stand from over the floor to one side: a side
        # of it is bright and the other dark, and its every face shows.
        light(f'lip.{k}', 'POINT', (11.2 * math.sin(a + .1), 11.2 * math.cos(a + .1), 1.7), 70, FLAME['colour'], shadow_soft_size=.06)
        light(f'lip.{k}.far', 'POINT', (11.2 * math.sin(a - .14), 11.2 * math.cos(a - .14), 1.5), 22, FLAME['colour'], shadow_soft_size=.06)
        # From either side, so that the wall beside the stand is lit too.
        for side in (-1, 1):
            c = a + side * .1
            light(f'spill.{k}.{side}', 'POINT', (11.4 * math.sin(c), 11.4 * math.cos(c), 1.95), spill / 2, FLAME['colour'], shadow_soft_size=.18)
        # The polished floor throws the fire back up under the bowl.
        light(f'floor.{k}', 'POINT', (11.0 * math.sin(a - .06), 11.0 * math.cos(a - .06), .3), 30, FLAME['colour'], shadow_soft_size=.3)
        # The wall behind the flame is brightest beside it.
        light(f'behind.{k}', 'POINT', (14.05 * math.sin(a), 14.05 * math.cos(a), 2.1), 26, FLAME['colour'], shadow_soft_size=.25)
        # The coals and the flame's root, which the rim takes the light of.
        light(f'root.{k}', 'POINT', (POST['ring'] * math.sin(a), POST['ring'] * math.cos(a), 2.0), 260, FLAME['colour'], shadow_soft_size=.12)
        # What a grate's embers throw on the stone about it.
        light(f'grate.{k}', 'POINT', (12.8 * math.sin(b), 12.8 * math.cos(b), .4), 7, (1, .12, .02), shadow_soft_size=.1)
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=13.1, fill_type='NGON')
    floor = bpy.context.object
    floor.name = 'floor.stand-in'
    floor.data.materials.append(plain('floor.stand-in', (.05, .048, .046), 0, .4))
    if key:
        light('key', 'AREA', (0, 0, 12), key, PALE, shape='DISK', size=9, specular_factor=0)
    world = bpy.data.worlds.new('dark')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.85, .92, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = fill
    bpy.context.scene.world = world
    # The bake's eye (`bake.py`), in the middle of the ring.
    eye = bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
    eye.location = (0, 0, 2)
    bpy.context.collection.objects.link(eye)
    bpy.context.scene.camera = eye
    bpy.context.scene.render.bake.view_from = 'ACTIVE_CAMERA'
    return made

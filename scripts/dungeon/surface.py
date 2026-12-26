"""How the Crypt's stonework is handed to the game: each stone's own place on the tiled maps, and in its corners' colours its shade,
its worn edges and how little of the room's light its hollows get, which Cycles measures."""
import bpy
import numpy as np
from stone import noise, ramp

# Metres one repeat of the stone's maps spans, as the Arena lays them (`SPAN` in `src/app/browser/arena/forge-assets.ts`).
SPAN = 2.6


def sheltered(objects, distance, samples, ledge):
    """
    To each object's corners, how much of the room's light reaches them, from .25 to 1, by how open they stand within `distance` m.
    What lies at the height of the `ledge` has half at least, for the wall that stands on it may be cut away.
    """
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.world = scene.world or bpy.data.worlds.new('open')
    scene.world.light_settings.distance = distance
    scene.render.bake.target = 'VERTEX_COLORS'
    out = {}
    for o in objects:
        layer = o.data.color_attributes.new(name='open', type='FLOAT_COLOR', domain='CORNER')
        o.data.color_attributes.active_color = layer
        if not o.data.materials:
            o.data.materials.append(bpy.data.materials.new('open'))
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO')
        values = np.empty(len(o.data.loops) * 4, dtype=np.float32)
        layer.data.foreach_get('color', values)
        corners = np.empty(len(o.data.loops), dtype=np.int64)
        o.data.loops.foreach_get('vertex_index', corners)
        height = read(o.data.vertices, None, 'co', 3)[corners, 2]
        out[o.name] = np.maximum(.25 + .75 * values.reshape(-1, 4)[:, 0], np.where(np.abs(height - ledge) < .06, .6, 0))
        o.data.color_attributes.remove(o.data.color_attributes['open'])
    return out


def read(owner, layer, field, width, kind=np.float32):
    values = np.empty(len(owner) * width, dtype=kind)
    owner.foreach_get(field, values)
    return values.reshape(-1, width) if width > 1 else values


def cut(flat, patch):
    """Each corner's place on the stone's maps, m: every stone is cut from another place of the rock, turned another way."""
    random = np.random.default_rng(0).random((patch.max() + 1, 4))[patch]
    turn = np.floor(random[:, 0] * 4) * np.pi / 2 + (random[:, 3] - .5) * .5
    return np.stack([flat[:, 0] * np.cos(turn) - flat[:, 1] * np.sin(turn) + random[:, 1] * SPAN,
                     flat[:, 0] * np.sin(turn) + flat[:, 1] * np.cos(turn) + random[:, 2] * SPAN], axis=1) / SPAN


def sawn(flat, patch):
    """Each corner's place on the timber's maps: every plank from another place, its grain along its length."""
    count = patch.max() + 1
    low, high = np.full((count, 2), np.inf), np.full((count, 2), -np.inf)
    np.minimum.at(low, patch, flat)
    np.maximum.at(high, patch, flat)
    size = (high - low)[patch]
    along = size[:, 0] > size[:, 1]
    across, run = np.where(along, flat[:, 1], flat[:, 0]), np.where(along, flat[:, 0], flat[:, 1])
    random = np.random.default_rng(1).random((count, 2))[patch]
    return np.stack([across * .9 + random[:, 0], run * .28 + random[:, 1]], axis=1)


def dress(o, openness, *, worn, hue=(1, 1, 1), tone=lambda places: 1.0, place=cut):
    """Gives `o` the maps' `place` and the corner colour the game reads. `worn` is how much lighter a worn edge is, `tone` a further
    share at each place."""
    mesh = o.data
    loops, corners = len(mesh.loops), np.empty(len(mesh.loops), dtype=np.int64)
    mesh.loops.foreach_get('vertex_index', corners)
    faces = np.empty(len(mesh.polygons), dtype=np.int64)
    mesh.polygons.foreach_get('loop_total', faces)
    patch = np.empty(len(mesh.polygons), dtype=np.int64)
    mesh.attributes['patch'].data.foreach_get('value', patch)
    patch = np.repeat(patch, faces)
    flat = read(mesh.uv_layers['flat'].data, None, 'uv', 2).astype(np.float64)
    at = place(flat, patch)
    for layer in list(mesh.uv_layers):
        mesh.uv_layers.remove(layer)
    # Places on the maps to a few millimetres and normals to a degree: what is finer only makes the file larger.
    mesh.uv_layers.new(name='map').data.foreach_set('uv', (np.round(at * 1024) / 1024).astype(np.float32).ravel())
    normals = read(mesh.corner_normals, None, 'vector', 3).astype(np.float64)
    mesh.normals_split_custom_set(np.round(normals * 48) / 48)
    places = read(mesh.vertices, None, 'co', 3).astype(np.float64)
    shade = read(mesh.attributes['shade'].data, None, 'value', 1)
    wear = read(mesh.attributes['wear'].data, None, 'value', 1)
    # No edge is worn all along.
    wear = wear * ramp(noise(places, 6, 11), .3, .62)
    light = (shade * (1 + worn * wear) * tone(places))[corners] * openness
    warm = (noise(places, 1.1, 5) - .5)[corners] * .12
    colour = np.ones((loops, 4), dtype=np.float32)
    colour[:, :3] = np.clip(light[:, None] * np.array(hue) * np.stack([1 + warm, np.ones(loops), 1 - warm], axis=1), 0, 1)
    made = mesh.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    made.data.foreach_set('color', colour.ravel())
    mesh.color_attributes.active_color = made
    mesh.color_attributes.render_color_index = mesh.color_attributes.find('Color')
    for name in ('shade', 'wear', 'patch'):
        mesh.attributes.remove(mesh.attributes[name])

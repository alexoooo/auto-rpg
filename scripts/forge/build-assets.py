"""
Blender 4.5 LTS: --background --factory-startup --python-exit-code 1 --python scripts/forge/build-assets.py [-- <samples>]

The Forge's delivery inputs, the same each time from the same seeds: `room.glb`, an eighth of the ring's walls, with the light
of the fires baked into its two maps; `floor.glb`, the whole floor; and the floor's and its metal's maps. The bake takes some
minutes; fewer samples than its 512 give a quicker, grainier look at a change.
"""
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from bake import bake  # noqa: E402
from floor import floor  # noqa: E402
from materials import ROOT, scan  # noqa: E402
from scene import cycles, lit_room  # noqa: E402

OUT = ROOT / 'assets/art/environment/forge'
SIDE = 1024


def save(name, rgb, colour):
    h, w = rgb.shape[:2]
    image = bpy.data.images.new(name, width=w, height=h, alpha=False)
    image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0, 1)
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw = str(OUT / f'{name}.png')
    image.file_format = 'PNG'
    image.save()
    bpy.data.images.remove(image)


def pixels(image):
    """A scan's stored values at half its size."""
    w, h = image.size
    a = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[:, :, :3]
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4


def smooth(a, times):
    """A map that repeats, each texel evened with its neighbours, `times` over."""
    for _ in range(times):
        a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5
    return a


def ridges(normal, reach):
    """Where a normal map's surface bulges, above 0, and where it is hollow, below, smoothed over `reach` texels."""
    x, y = smooth(normal[:, :, 0], reach), smooth(normal[:, :, 1], reach)
    # An image's rows run up from its foot here, and so does the map's green.
    out = (np.roll(x, -1, 1) - np.roll(x, 1, 1)) + (np.roll(y, -1, 0) - np.roll(y, 1, 0))
    return out / out.std()


def slab_maps():
    """The slabs' stone, from a scanned rock that has flaked: its relief kept, its colour taken down to a dark slate."""
    raw = pixels(scan('rock_face', 'diff'))
    # Its finest grain is left out: a slab is worn smooth between its flakes.
    grey = smooth(raw.mean(axis=2), 4)
    grey = grey / grey.mean()
    normal = pixels(scan('rock_face', 'nor_gl')) * 2 - 1
    edge, broad = ridges(normal, 3), ridges(normal, 12)
    shade = tiled(5, 21) * .5 + tiled(13, 22) * .3 + tiled(37, 23) * .2
    # Dirt lies in the hollows; an edge is bruised pale, more of it in some places than in others.
    hollow = np.clip(-edge * .2 - broad * .12 - .06, 0, .7)
    pale = np.clip(edge - 1.1, 0, 2.2) * (.4 + 1.5 * np.clip((tiled(11, 32) - .3) * 2, 0, 1))
    light = .105 * np.power(grey, .75) * (.66 + .68 * shade) * (1 - hollow) * (1 + 1.0 * pale)
    warm = (tiled(7, 41) - .5) * .16
    save('slab-color', np.sqrt(np.clip(light, 0, 1))[:, :, None] * np.stack([1.04 + warm / 2, .985 * np.ones_like(warm), .985 - warm / 2], axis=2), True)
    normal[:, :, :2] *= .85
    save('slab-normal', normal / np.linalg.norm(normal, axis=2, keepdims=True) * .5 + .5, False)
    # Where feet have been it shines; in the hollows and in patches it is dull.
    rough = np.clip(.2 + .22 * hollow + .2 * (tiled(9, 27) - .4) + .03 * (tiled(200, 28) - .5), .13, 1)
    save('slab-orm', np.stack([1 - hollow, rough, np.zeros_like(rough)], axis=2), False)


def tiled(cells, seed):
    """Value noise that repeats over the map, `cells` to a side."""
    t = np.arange(SIDE) * cells / SIDE
    i, f = np.floor(t).astype(int), t % 1
    f = f * f * (3 - 2 * f)
    grid = np.random.default_rng(seed).random((cells, cells))
    a, b = grid[i][:, i], grid[i][:, (i + 1) % cells]
    c, d = grid[(i + 1) % cells][:, i], grid[(i + 1) % cells][:, (i + 1) % cells]
    x, y = f[None, :], f[:, None]
    return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y


def scratches(count, seed):
    """Fine straight scratches every way over a map that repeats, each from 0 to 1 deep."""
    rng = np.random.default_rng(seed)
    out = np.zeros((SIDE, SIDE), dtype=np.float32)
    for _ in range(count):
        n = int(rng.uniform(20, 170))
        a, bend = rng.uniform(0, np.pi), rng.uniform(-.0015, .0015)
        t = np.arange(n)
        x = (rng.uniform(0, SIDE) + t * np.cos(a + bend * t)).astype(int) % SIDE
        y = (rng.uniform(0, SIDE) + t * np.sin(a + bend * t)).astype(int) % SIDE
        out[y, x] = np.maximum(out[y, x], rng.uniform(.25, 1) * np.sin(np.pi * (t + .5) / n))
    return out


def metal_maps():
    """Old brass: tarnished brown in crisp-edged patches and in its pits, bright where it is rubbed and along its scratches."""
    normal = pixels(scan('rock_face', 'nor_gl')) * 2 - 1
    edge = ridges(normal, 1)
    cloud = tiled(7, 1) * .45 + tiled(17, 2) * .3 + tiled(53, 3) * .25
    tarnish = np.clip((cloud - .48) * 6 - edge * .3, 0, 1)
    pits = np.clip((.3 - tiled(150, 4)) * 9, 0, 1) * np.clip((tiled(23, 5) - .35) * 4, 0, 1)
    line = scratches(1500, 6) * (1 - .6 * tarnish)
    dull = np.clip(.1 + .72 * tarnish + .6 * pits + .1 * np.clip(-edge, 0, 2) - .5 * line, 0, 1)[:, :, None]
    bright, brown = np.array([.95, .77, .45]), np.array([.46, .315, .165])
    save('bronze-color', (bright + (brown - bright) * dull) * (.9 + .2 * tiled(380, 7)[:, :, None]), True)
    dull = dull[:, :, 0]
    save('bronze-orm', np.stack([1 - .5 * pits, np.clip(.3 + .42 * dull + .12 * tiled(90, 8), 0, 1), .95 - .5 * dull], axis=2), False)
    # The rock's own flakes, faint, stand for dents.
    dy, dx = np.gradient(tiled(27, 9) * 7 + tiled(71, 10) * 2.4 - line * .7 - pits * 1.2)
    normal[:, :, :2] = normal[:, :, :2] * .45 - np.stack([dx, dy], axis=2)
    save('bronze-normal', normal / np.linalg.norm(normal, axis=2, keepdims=True) * .5 + .5, False)


def rounded(objects):
    """Places to a quarter of a millimetre and map places to an eighth of a texel: what is finer only makes the file larger."""
    for o in objects:
        places = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
        o.data.vertices.foreach_get('co', places)
        o.data.vertices.foreach_set('co', np.round(places * 4096) / 4096)
        for layer in o.data.uv_layers:
            at = np.empty(len(o.data.loops) * 2, dtype=np.float32)
            layer.data.foreach_get('uv', at)
            layer.data.foreach_set('uv', np.round(at * 16384) / 16384)


def export(objects, filename, normals):
    rounded(objects)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        o.data.materials.clear()
    bpy.ops.export_scene.gltf(filepath=str(OUT / filename), export_format='GLB', use_selection=True, export_yup=True,
                              export_normals=normals, export_texcoords=True, export_materials='NONE',
                              export_vertex_color='ACTIVE' if normals else 'NONE')


def main():
    samples = int(sys.argv[sys.argv.index('--') + 1]) if '--' in sys.argv else 512
    OUT.mkdir(parents=True, exist_ok=True)
    pieces = lit_room()
    cycles(samples)
    arcade = [o for name, o in pieces.items() if name.startswith('arcade')]
    parapet = [o for name, o in pieces.items() if not name.startswith('arcade')]
    # The wall over the arches is far from every eye and goes into the dark.
    bake(arcade, 2048, 'arcade', OUT, lambda name, height: .6 if height > 5.2 else 1)
    # The braziers stand nearest, and are what an eye goes to.
    bake(parapet, 2048, 'parapet', OUT, lambda name, height: 1.9 if name == 'brazier' else 1)
    for o in pieces.values():
        for name in [layer.name for layer in o.data.uv_layers if layer.name != 'baked']:
            o.data.uv_layers.remove(o.data.uv_layers[name])
    export(pieces.values(), 'room.glb', False)
    ground = floor(random.Random(20260714))
    export(ground, 'floor.glb', True)
    slab_maps()
    metal_maps()
    for o in [*pieces.values(), *ground]:
        print(o.name, len(o.data.vertices), 'corners', len(o.data.polygons), 'faces')


main()

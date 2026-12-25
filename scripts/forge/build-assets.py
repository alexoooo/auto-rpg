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


def crossed(a):
    """A map with itself across it, so that the scan's grain runs no one way."""
    return (a + a.transpose(1, 0, 2)) / 2


def slab_maps():
    """The slabs' stone, from a scanned cliff: its cracks kept, its colour taken down to a dark, near-grey slate."""
    raw = crossed(pixels(scan('marble_cliff_05', 'diff')))
    grey = raw.mean(axis=2, keepdims=True)
    rgb = grey + (raw - grey) * .3
    # Dark pits, as feet and dropped iron leave them, and a slow change of shade over the stone.
    speck = tiled(230, 11) * .6 + tiled(97, 12) * .4
    shade = tiled(5, 21) * .5 + tiled(13, 22) * .3 + tiled(37, 23) * .2
    # Short curled marks, pale where the chisel bruised the stone.
    curl = np.clip(1 - np.abs(tiled(67, 31) - .5) * 13, 0, 1) * np.clip((tiled(41, 32) - .5) * 5, 0, 1)
    rgb = np.power(np.clip(rgb / .62, 0, 1.3), .8) * .25
    rgb *= ((.62 + .76 * shade) * (1 - .3 * np.clip((.27 - speck) * 8, 0, 1)) * (1 + .8 * curl))[:, :, None] * [1.07, .975, 1]
    save('slab-color', rgb, True)
    normal = pixels(scan('marble_cliff_05', 'nor_gl')) * 2 - 1
    normal = normal + normal.transpose(1, 0, 2)[:, :, [1, 0, 2]]
    # Split along its layers, the stone lies in low ripples; the pits are cut into them.
    ripple = np.abs(tiled(19, 24) - .5) * 9 + np.abs(tiled(43, 25) - .5) * 4.5 + tiled(101, 26) * 1.9
    dy, dx = np.gradient(ripple - .6 * np.clip((.27 - speck) * 8, 0, 1))
    normal[:, :, :2] = normal[:, :, :2] * .8 - np.stack([dx, dy], axis=2) * 2.1
    save('slab-normal', normal / np.linalg.norm(normal, axis=2, keepdims=True) * .5 + .5, False)
    rough = crossed(pixels(scan('marble_cliff_05', 'rough'))).mean(axis=2)
    rough = (rough - rough.mean()) / rough.std()
    dark = np.clip((.5 - grey[:, :, 0]) * 1.6, 0, .6)
    orm = np.stack([1 - dark, np.clip(.2 + rough * .06 + dark * .3 + .3 * tiled(9, 27), .16, 1), np.zeros_like(rough)], axis=2)
    save('slab-orm', orm, False)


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


def metal_maps():
    """Old brass: bright where feet have rubbed it, tarnished in its pits, where it is less a mirror and more a paint."""
    broad, medium, grain, fine = tiled(6, 1), tiled(29, 2), tiled(140, 3), tiled(420, 4)
    pits = np.clip((medium * .5 + grain * .5 - .5) * 3.2, 0, 1)
    dull = np.clip(.2 + pits * .4 + (broad - .5) * .3, 0, 1)
    bright, brown = np.array([.93, .78, .46]), np.array([.55, .42, .23])
    rgb = bright + (brown - bright) * dull[:, :, None]
    save('bronze-color', rgb * (.86 + .28 * fine[:, :, None]), True)
    save('bronze-orm', np.stack([np.ones_like(dull), .4 + .35 * dull + .1 * fine, .9 - .5 * dull], axis=2), False)
    # Dents and fine scratches.
    dy, dx = np.gradient(tiled(31, 5) * 5 + tiled(83, 6) * 2 + grain * .5)
    normal = np.stack([-dx, -dy, np.ones_like(dx)], axis=2) * [.9, .9, 1]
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
    bake(parapet, 2048, 'parapet', OUT, lambda name, height: 1.4 if name == 'brazier' else 1)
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

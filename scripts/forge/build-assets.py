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


def save(name, rgb, colour, alpha=None):
    h, w = rgb.shape[:2]
    image = bpy.data.images.new(name, width=w, height=h, alpha=alpha is not None)
    image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0, 1)
    if alpha is not None:
        rgba[:, :, 3] = np.clip(alpha, 0, 1)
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
    return halved(a)


def halved(a):
    """A map of half as many texels a side."""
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


def flakes(cells, layers, seed):
    """Stone that has split in thin layers: how high each place is, in layers, and where a layer breaks off, from 0 to 1."""
    high = (tiled(cells, seed) * .62 + tiled(cells * 3 + 1, seed + 1) * .27 + tiled(cells * 8 + 3, seed + 2) * .11) * layers
    part = high % 1
    # A layer runs out here and there, and its edge with it.
    kept = np.clip((tiled(cells + 4, seed + 3) - .42) * 6, 0, 1)
    fall = np.clip((part - .84) / .16, 0, 1)
    return (np.floor(high) + fall * fall * (3 - 2 * fall)) * kept + high * (1 - kept), np.clip(1 - np.abs(part - .9) / .1, 0, 1) * kept


def hewn(cells, seed):
    """Where a face hewn in creased facets, the broadest of them `cells` to a side, is lit from one side: 0 on the level, higher toward the light."""
    high = sum(np.abs(tiled(round(cells * f), seed + i) * 2 - 1) / f for i, f in enumerate((1, 1.9, 3.7, 6.1)))
    # Bent out of the noise's own square grid.
    row, column = np.mgrid[0:SIDE, 0:SIDE]
    for at, bend in ((8, 48), (31, 13)):
        row = row + bend * tiled(at, seed + 5 + at)
        column = column + bend * tiled(at, seed + 6 + at)
    high = high[row.astype(int) % SIDE, column.astype(int) % SIDE]
    dy, dx = np.gradient(smooth(high, 1))
    # The light comes from one way here and from another there: from one alone the facets would run in stripes.
    share = np.clip((tiled(7, seed + 9) - .5) * 5 + .5, 0, 1)
    lit = (dx * .55 + dy * .83) * share + (dx * .8 - dy * .6) * (1 - share)
    lit = lit / lit.std()
    return np.where(lit > 0, lit ** 1.45, lit * .6)


def slab_maps():
    """The slabs' stone: a scanned rock's fine grain and relief, dark, paler in patches, its hewn facets and small bruised edges painted in."""
    grey = pixels(scan('rock_face', 'diff')).mean(axis=2)
    grey = grey / smooth(grey, 40)
    normal = pixels(scan('rock_face', 'nor_gl')) * 2 - 1
    patch = np.clip((tiled(6, 21) * .4 + tiled(15, 22) * .35 + tiled(41, 23) * .25 - .28) * 2.2, 0, 1)
    small, curl = flakes(38, 4, 61)
    pale = curl * np.clip((tiled(19, 32) - .4) * 4, 0, 1)
    dy, dx = np.gradient(small * 2.4 + patch * 2)
    normal[:, :, :2] = normal[:, :, :2] * .85 - np.stack([dx, dy], axis=2)
    # Its facets are painted, since the game's own light falls too steeply to find them. Each slab turns them its own way.
    facets = np.clip(1 + .32 * hewn(20, 80) * (.4 + 1.2 * tiled(9, 90)), .35, 3)
    light = .15 * np.power(grey, 1.5) * (.78 + .44 * patch) * facets * (1 + .6 * pale)
    warm = (tiled(7, 41) - .5) * .12
    save('slab-color', np.sqrt(np.clip(light, 0, 1))[:, :, None] * np.stack([1.02 + warm / 2, .985 * np.ones_like(warm), .985 - warm / 2], axis=2), True)
    save('slab-normal', normal / np.linalg.norm(normal, axis=2, keepdims=True) * .5 + .5, False)
    # Where feet have been it shines; between those places it is dull.
    rough = np.clip(.42 - .18 * patch + .1 * (tiled(9, 27) - .5), .22, 1)
    save('slab-orm', np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], axis=2), False)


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


def moss_map():
    """A patch of moss: tufts, thick in its middle, thinning to a stain at its rim."""
    y, x = np.mgrid[0:SIDE, 0:SIDE] / SIDE * 2 - 1
    tuft = tiled(9, 71) * .4 + tiled(23, 72) * .35 + tiled(61, 73) * .25
    thick = tuft + .62 - 1.15 * np.hypot(x, y)
    leaf = tiled(110, 74) * .5 + tiled(43, 75) * .5
    light = np.clip(.35 + thick * .9, 0, 1) * (.25 + 1.3 * np.clip(leaf - .2, 0, 1) ** 1.5)
    colour = light[:, :, None] * np.array([.3, .34, .13])
    save('moss', halved(halved(colour)), True, halved(halved((np.clip((thick - .35) * 2.6, 0, 1) * np.clip(leaf * 2.6 - .5, 0, 1))[:, :, None]))[:, :, 0])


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
    cloud = tiled(13, 1) * .4 + tiled(37, 2) * .33 + tiled(101, 3) * .27
    tarnish = np.clip((cloud - .48) * 6 - edge * .3, 0, 1)
    pits = np.clip((.3 - tiled(150, 4)) * 9, 0, 1) * np.clip((tiled(23, 5) - .35) * 4, 0, 1)
    line = scratches(1500, 6) * (1 - .6 * tarnish)
    dull = np.clip(.1 + .72 * tarnish + .6 * pits + .1 * np.clip(-edge, 0, 2) - .5 * line, 0, 1)[:, :, None]
    bright, brown = np.array([.95, .77, .45]), np.array([.46, .315, .165])
    save('bronze-color', halved((bright + (brown - bright) * dull) * (.9 + .2 * tiled(380, 7)[:, :, None])), True)
    dull = dull[:, :, 0]
    save('bronze-orm', halved(np.stack([1 - .5 * pits, np.clip(.38 + .36 * dull + .12 * tiled(90, 8), 0, 1), .62 - .3 * dull], axis=2)), False)
    # The rock's own flakes, faint, stand for dents.
    dy, dx = np.gradient(tiled(27, 9) * 7 + tiled(71, 10) * 2.4 - line * .7 - pits * 1.2)
    normal[:, :, :2] = normal[:, :, :2] * .45 - np.stack([dx, dy], axis=2)
    normal = halved(normal)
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
    bake(arcade, 2048, 'arcade', OUT, lambda name, height: .6 if height > 6.2 else 1)
    # The braziers stand nearest, and are what an eye goes to.
    bake(parapet, 2048, 'parapet', OUT, lambda name, height: 1.9 if name == 'brazier' else 1)
    for o in pieces.values():
        for name in [layer.name for layer in o.data.uv_layers if layer.name != 'baked']:
            o.data.uv_layers.remove(o.data.uv_layers[name])
    export(pieces.values(), 'room.glb', False)
    ground = floor(random.Random(20260714))
    export(ground, 'floor.glb', True)
    slab_maps()
    moss_map()
    metal_maps()
    for o in [*pieces.values(), *ground]:
        print(o.name, len(o.data.vertices), 'corners', len(o.data.polygons), 'faces')


main()

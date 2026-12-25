"""The room's light laid into one map to a group of pieces: every stone unfolded, the patches packed, Cycles' light baked."""
import bpy
import numpy as np

# The light each map's full strength stands for, little more than its stone's brightest edges, so that its compression keeps
# the stone's detail; `forge-assets.ts` gives it back.
BRIGHTEST = {'arcade': .5, 'parapet': 2.5}
# About how many of a map's texels one pixel of a screen covers where the camera usually stands.
PIXEL = {'arcade': 2, 'parapet': 4}


def pack(sizes, side, pad):
    """The largest scale at which rectangles of `sizes` (w, h) fit a square of `side` texels, `pad` between them, and where each goes."""
    order = np.argsort(-sizes[:, 1])

    def place(scale):
        spots = np.zeros((len(sizes), 2))
        x = y = pad
        row = 0
        for i in order:
            w, h = np.ceil(sizes[i] * scale) + pad
            if x + w > side:
                x, y, row = pad, y + row, 0
            if x + w > side or y + h > side:
                return None
            spots[i] = x, y
            x += w
            row = max(row, h)
        return spots
    low, high = 1.0, 4000.0
    for _ in range(40):
        middle = (low + high) / 2
        if place(middle) is None:
            high = middle
        else:
            low = middle
    return low, place(low)


def lay_out(objects, side, density):
    """Gives `objects` one map of `side` texels between them, a patch to a stone; `density` (its object's name, its height, m) weighs what a patch gets."""
    patches = []
    for o in objects:
        mesh = o.data
        loops = np.empty(len(mesh.loops) * 2)
        mesh.uv_layers['flat'].data.foreach_get('uv', loops)
        loops = loops.reshape(-1, 2)
        ids = np.empty(len(mesh.polygons), dtype=np.int64)
        mesh.attributes['patch'].data.foreach_get('value', ids)
        starts = np.empty(len(mesh.polygons), dtype=np.int64)
        totals = np.empty(len(mesh.polygons), dtype=np.int64)
        mesh.polygons.foreach_get('loop_start', starts)
        mesh.polygons.foreach_get('loop_total', totals)
        heights = np.empty(len(mesh.vertices) * 3)
        mesh.vertices.foreach_get('co', heights)
        corner = np.empty(len(mesh.loops), dtype=np.int64)
        mesh.loops.foreach_get('vertex_index', corner)
        heights = heights.reshape(-1, 3)[corner, 2]
        of = np.repeat(ids, totals)
        for one in np.unique(ids):
            mine = np.flatnonzero(of == one)
            patches.append((o, mine, loops[mine] * density(o.name, heights[mine].mean())))
    turned = []
    for o, mine, uv in patches:
        uv = uv - uv.min(axis=0)
        if uv[:, 1].max() > uv[:, 0].max():
            uv = np.stack([uv[:, 1].max() - uv[:, 1], uv[:, 0]], axis=1)
        turned.append(uv)
    sizes = np.array([uv.max(axis=0) for uv in turned])
    scale, spots = pack(sizes, side, 6)
    print(f'{len(patches)} patches at {scale:.0f} texels to the metre, {(sizes.prod(axis=1).sum() * scale ** 2) / side ** 2:.0%} of the map')
    maps = {o.name: np.zeros((len(o.data.loops), 2)) for o in objects}
    for (o, mine, _), uv, spot in zip(patches, turned, spots):
        maps[o.name][mine] = (uv * scale + spot) / side
    for o in objects:
        layer = o.data.uv_layers.new(name='baked')
        layer.data.foreach_set('uv', maps[o.name].astype(np.float32).ravel())
        o.data.uv_layers.active = layer


def bake(objects, side, name, out, density=lambda name, height: 1.0):
    """Bakes the light on `objects` into `name`-light.png in `out`, a picture of `side` texels, its strength over what is its brightest and its shine as the camera sees it."""
    lay_out(objects, side, density)
    path = out / f'{name}-light.png'
    image = bpy.data.images.new(path.stem, side, side, float_buffer=True, alpha=False)
    for material in {slot.material for o in objects for slot in o.material_slots}:
        node = material.node_tree.nodes.get('baked') or material.node_tree.nodes.new('ShaderNodeTexImage')
        node.name = 'baked'
        node.image = image
        material.node_tree.nodes.active = node
    # One object is baked in a fraction of the time of its pieces, so a joined copy stands in for them.
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        copy = o.copy()
        copy.data = o.data.copy()
        bpy.context.collection.objects.link(copy)
        copy.select_set(True)
        bpy.context.view_layer.objects.active = copy
        o.hide_render = True
    bpy.ops.object.join()
    joined = bpy.context.object
    bpy.ops.object.bake(type='COMBINED', margin=5, use_clear=True)
    bpy.data.objects.remove(joined)
    for o in objects:
        o.hide_render = False
    light = np.empty(side * side * 4, dtype=np.float32)
    image.pixels.foreach_get(light)
    light = np.maximum(light.reshape(side, side, 4)[:, :, :3], 0) / BRIGHTEST[name]
    print(f'{path.name}: the mean light {light.mean() * BRIGHTEST[name]:.3f}, {np.mean(light.max(axis=2) > 1):.2%} over the brightest')
    # A screen's pixel covers several texels and would blur the stone's marks away: they are drawn out again at its size.
    def around(reach):
        return sum(np.roll(light, way * reach, axis) for way in (-1, 1) for axis in (0, 1)) / 4
    reach = PIXEL[name]
    light = np.clip(light + .4 * (light - around(reach // 2)) + .6 * (light - around(reach)), light * .4, light * 1.7)
    light /= np.maximum(light.max(axis=2, keepdims=True), 1)
    coded = np.where(light <= .0031308, light * 12.92, 1.055 * np.power(np.maximum(light, 1e-9), 1 / 2.4) - .055)
    coded_image = bpy.data.images.new(f'{path.stem}.coded', side, side, alpha=False)
    pixels = np.ones((side, side, 4), dtype=np.float32)
    pixels[:, :, :3] = coded
    coded_image.pixels.foreach_set(pixels.ravel())
    coded_image.filepath_raw = str(path)
    coded_image.file_format = 'PNG'
    coded_image.save()

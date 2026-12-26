"""The room's surfaces for Cycles: scanned stone (Poly Haven, CC0), iron, cloth, embers. Scans are fetched once, by their hashes."""
import hashlib
import math
import urllib.request
from pathlib import Path
import bpy
import numpy as np
from stone import noise

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / '.cache/art/scans'
HAVEN = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/'
SCANS = {
    'rock_face_03_diff_2k.jpg': '644ee79df7ffbf5f6afc330b64dd3f33794bab8820915fe61ffe0c88ecfd7ece',
    'rock_face_03_rough_2k.jpg': '9ca3e9e196685f702328f24d66f039b72f5330fc35cf2a2c265cfa50a7916301',
    'rock_face_03_disp_2k.jpg': '5d24ec5a7f4f7333bcf9c158f63d0059d9a3ba234eeff7570a5f6cf2f4522cd5',
    'rock_face_diff_2k.jpg': 'b989c832327538a9e546cca359417acb9a657d041f300407e8398daaf743f5bc',
    'rock_face_nor_gl_2k.jpg': '352b87db2502d54487b0ed8abdfb621fae2abf7d360a281b419f567346178cf0',
    'rock_08_diff_2k.jpg': '1d55cc7c6357ad30b9486c38f280c6da095a0a07246b2659403a3a36006db521',
    'rock_08_nor_gl_2k.jpg': '5577d9766de427110c43b4d50be021389599421fd3f0249b1ee07e40bf27738e',
    'worn_rock_natural_01_diff_2k.jpg': '084e528a8b63684cf6cd9c9c1d44cef32a8f4c9e8404394a4a1a40c70cbf000d',
    'worn_rock_natural_01_nor_gl_2k.jpg': '51fb7b64eda0d68babd621c43a06d89300d789f27fbe63d917cd7b6ab93365cb',
}


def scan(name, channel):
    """A 2k map of Poly Haven's `name`, by its hash in SCANS; one not listed yet is printed to be."""
    file = f'{name}_{channel}_2k.jpg'
    path = CACHE / file
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(f'{HAVEN}{name}/{file}', headers={'User-Agent': 'asset-browser'})
        path.write_bytes(urllib.request.urlopen(request, timeout=60).read())
    found = hashlib.sha256(path.read_bytes()).hexdigest()
    if SCANS.get(file) != found:
        raise ValueError(f'{file} is {found}, not {SCANS.get(file)}')
    image = bpy.data.images.load(str(path), check_existing=True)
    if channel != 'diff':
        image.colorspace_settings.name = 'Non-Color'
    return image


class Nodes:
    """A material's node tree, written as expressions."""

    def __init__(self, name):
        self.material = bpy.data.materials.new(name)
        self.material.use_nodes = True
        self.tree = self.material.node_tree
        self.surface = self.tree.nodes['Principled BSDF']

    def node(self, kind, settings=None, **inputs):
        made = self.tree.nodes.new(kind)
        for key, value in (settings or {}).items():
            setattr(made, key, value)
        for key, value in inputs.items():
            self.put(made.inputs[int(key[1:]) if key[0] == '_' else key.replace('_', ' ')], value)
        return made

    def put(self, socket, value):
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, socket)
        else:
            socket.default_value = value

    def math(self, operation, a, b=0.0):
        return self.node('ShaderNodeMath', {'operation': operation}, _0=a, _1=b).outputs[0]

    def mix(self, blend, share, a, b):
        made = self.node('ShaderNodeMix', {'data_type': 'RGBA', 'blend_type': blend})
        for socket, value in [(0, share), (6, a), (7, b)]:
            self.put(made.inputs[socket], value)
        return made.outputs[2]

    def attribute(self, name):
        return self.node('ShaderNodeAttribute', {'attribute_name': name}).outputs['Fac']

    def map(self, image, vector):
        return self.node('ShaderNodeTexImage', {'image': image, 'projection': 'BOX', 'projection_blend': .25}, Vector=vector).outputs['Color']


def sooted(n, place, colour):
    """`colour` lost in the dark as the wall rises, so that nothing is left to see where it ends, and how much is left of it."""
    height = n.node('ShaderNodeSeparateXYZ', None, Vector=place).outputs[2]
    left = n.node('ShaderNodeMapRange', {'interpolation_type': 'SMOOTHSTEP'}, Value=height, _1=4.2, _2=6.5, _3=1.0, _4=0.0).outputs[0]
    return n.mix('MULTIPLY', 1.0, colour, n.node('ShaderNodeCombineColor', None, Red=left, Green=left, Blue=left).outputs[0]), left


def mean(image):
    """The one colour an image comes to from afar."""
    pixels = np.empty(len(image.pixels), 'f4')
    image.pixels.foreach_get(pixels)
    return (*(pixels.reshape(-1, 4)[:, :3] ** 2.2).mean(axis=0).tolist(), 1)


def stone(name, asset, metres, tint, saturation, *, bump=.02, wear=.55, rough=(.45, .95), moss=0.0, chisel=6.5, hollows=.013, cracks=2.2, bright=5.2, deep=.6, flakes=.35, edges=.016, calm=0.0, whole=0.0, strokes=22.0, stains=.55, rubbed=(1, .94, .87)):
    """Scanned rock laid by the stone's own place in space, shifted from block to block, its worn edges lighter, `edges` m wide.

    `calm` is how far its own mottling is evened out, `whole` how far its worn edges run on without a break,
    `strokes` how many breaks they have to a metre, `stains` how light its darkest stains are, and `rubbed` the
    colour its worn edges take."""
    n = Nodes(name)
    shade = n.attribute('shade')
    place = n.node('ShaderNodeTexCoord').outputs['Object']
    shift = n.node('ShaderNodeCombineXYZ', None, X=n.math('MULTIPLY', shade, 61.7), Y=n.math('MULTIPLY', shade, 113.3), Z=n.math('MULTIPLY', shade, 87.1))
    at = n.node('ShaderNodeVectorMath', {'operation': 'ADD'}, _0=place, _1=shift.outputs[0]).outputs[0]
    at = n.node('ShaderNodeVectorMath', {'operation': 'SCALE'}, _0=at, Scale=1 / metres).outputs[0]
    colour = n.map(scan(asset, 'diff'), at)
    colour = n.mix('MIX', calm, colour, mean(scan(asset, 'diff')))
    colour = n.node('ShaderNodeHueSaturation', None, Saturation=saturation, Color=colour).outputs[0]
    colour = n.mix('MULTIPLY', 1.0, colour, (*tint, 1))
    value = n.node('ShaderNodeCombineColor', None, Red=shade, Green=shade, Blue=shade).outputs[0]
    colour = n.mix('MULTIPLY', 1.0, colour, value)
    # Cracks run through it, here and there, in broken lines.
    strayed = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=5.0, Detail=5.0, Roughness=.7).outputs[1]
    strayed = n.node('ShaderNodeVectorMath', {'operation': 'MULTIPLY_ADD'}, _0=strayed, _1=(.3, .3, .3), _2=place).outputs[0]
    crack = n.node('ShaderNodeTexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=strayed, Scale=cracks, Randomness=1.0).outputs[0]
    crack = n.node('ShaderNodeMapRange', None, Value=crack, _1=.0, _2=.022, _3=1.0, _4=.0).outputs[0]
    kept = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=2.3, Detail=2.0).outputs[0]
    crack = n.math('MULTIPLY', crack, n.node('ShaderNodeMapRange', None, Value=kept, _1=.46, _2=.56).outputs[0])
    dark = n.math('SUBTRACT', 1.0, n.math('MULTIPLY', crack, deep))
    colour = n.mix('MULTIPLY', 1.0, colour, n.node('ShaderNodeCombineColor', None, Red=dark, Green=dark, Blue=dark).outputs[0])
    # What sticks out is rubbed bright: the block's rim as it was worn and every edge of it, in thin broken lines.
    broken = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=strokes, Detail=6.0, Roughness=.75).outputs[0]
    broken = n.node('ShaderNodeMapRange', None, Value=broken, _1=.43 - .15 * whole, _2=.53 - .15 * whole).outputs[0]
    rounded = n.node('ShaderNodeBevel', {'samples': 6}, Radius=edges).outputs[0]
    true = n.node('ShaderNodeNewGeometry').outputs['Normal']
    turned = n.math('SUBTRACT', 1.0, n.node('ShaderNodeVectorMath', {'operation': 'DOT_PRODUCT'}, _0=rounded, _1=true).outputs[1])
    edge = n.node('ShaderNodeMapRange', None, Value=turned, _1=.008, _2=.07).outputs[0]
    worn = n.math('MULTIPLY', n.math('MAXIMUM', n.math('MULTIPLY', n.attribute('wear'), wear), edge), broken)
    # Where a flake has come off a face its edge is sharp and new: short strokes, few together, that lie every way.
    flake = n.node('ShaderNodeTexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=strayed, Scale=13.0, Randomness=1.0).outputs[0]
    flake = n.node('ShaderNodeMapRange', None, Value=flake, _1=.5 * edges, _2=1.75 * edges, _3=1.0, _4=.0).outputs[0]
    few = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=9.0, Detail=2.0).outputs[0]
    flake = n.math('MULTIPLY', flake, n.node('ShaderNodeMapRange', None, Value=few, _1=.53, _2=.6, _3=.0, _4=flakes).outputs[0])
    worn = n.math('MAXIMUM', worn, flake)
    lighter = n.mix('MULTIPLY', 1.0, colour, (*(bright * part for part in rubbed), 1))
    colour = n.mix('MIX', worn, colour, lighter)
    broad = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=1.3, Detail=5.0, Roughness=.6).outputs[0]
    stain = n.node('ShaderNodeMapRange', None, Value=broad, _1=.35, _2=.7, _3=stains, _4=1.12).outputs[0]
    colour = n.mix('MULTIPLY', 1.0, colour, n.node('ShaderNodeCombineColor', None, Red=stain, Green=stain, Blue=stain).outputs[0])
    # Dirt lies in the rock's hollows and its heights are rubbed, so that it is stone in the shade too, where no light rakes it.
    rock = n.map(scan(asset, 'disp'), at)
    high = n.node('ShaderNodeMapRange', None, Value=rock, _1=.3, _2=.7, _3=1 - .22 * (1 - calm), _4=1 + .14 * (1 - calm)).outputs[0]
    colour = n.mix('MULTIPLY', 1.0, colour, n.node('ShaderNodeCombineColor', None, Red=high, Green=high, Blue=high).outputs[0])
    colour, soot = sooted(n, place, colour)
    n.put(n.surface.inputs['Specular IOR Level'], n.math('MULTIPLY', soot, .9))
    if moss:
        height = n.node('ShaderNodeSeparateXYZ', None, Vector=place).outputs[2]
        low = n.node('ShaderNodeMapRange', None, Value=height, _1=.02, _2=.55, _3=1.0, _4=0.0).outputs[0]
        grown = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=3.1, Detail=8.0, Roughness=.7).outputs[0]
        grown = n.node('ShaderNodeMapRange', None, Value=grown, _1=.42, _2=.58).outputs[0]
        colour = n.mix('MIX', n.math('MULTIPLY', n.math('MULTIPLY', low, grown), moss), colour, (.045, .06, .016, 1))
    n.put(n.surface.inputs['Base Color'], colour)
    # Worn edges and patches of old soot and damp shine; the rest is dull.
    damp = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=5.0, Detail=6.0, Roughness=.65).outputs[0]
    gloss = n.node('ShaderNodeMapRange', None, Value=n.math('SUBTRACT', damp, n.math('MULTIPLY', worn, .2)),
                   _1=.36, _2=.58, _3=rough[0], _4=rough[1]).outputs[0]
    n.put(n.surface.inputs['Roughness'], gloss)
    # The mason's chisel left shallow hollows that meet in ridges; the rock's own breaks run through them.
    bent = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=6.0, Detail=3.0).outputs[1]
    bent = n.node('ShaderNodeVectorMath', {'operation': 'MULTIPLY_ADD'}, _0=bent, _1=(.16, .16, .16), _2=place).outputs[0]
    hollow = n.node('ShaderNodeTexVoronoi', {'feature': 'F1'}, Vector=bent, Scale=chisel, Randomness=1.0).outputs[0]
    relief = n.node('ShaderNodeBump', None, Strength=1.0, Distance=hollows, Height=hollow)
    relief = n.node('ShaderNodeBump', None, Strength=1.0, Distance=bump, Height=rock, Normal=relief.outputs[0])
    fine = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=70.0, Detail=4.0).outputs[0]
    relief = n.node('ShaderNodeBump', None, Strength=.35, Distance=.004, Height=fine, Normal=relief.outputs[0])
    relief = n.node('ShaderNodeBump', None, Strength=1.0, Distance=.008, Height=dark, Normal=relief.outputs[0])
    n.put(n.surface.inputs['Normal'], relief.outputs[0])
    return n.material


def plain(name, colour, metallic=0.0, rough=.8):
    n = Nodes(name)
    n.put(n.surface.inputs['Base Color'], (*colour, 1))
    n.put(n.surface.inputs['Metallic'], metallic)
    n.put(n.surface.inputs['Roughness'], rough)
    return n.material


def mortar(name, colour):
    n = Nodes(name)
    place = n.node('ShaderNodeTexCoord').outputs['Object']
    lost, left = sooted(n, place, (*colour, 1))
    n.put(n.surface.inputs['Base Color'], lost)
    n.put(n.surface.inputs['Specular IOR Level'], n.math('MULTIPLY', left, .3))
    n.put(n.surface.inputs['Roughness'], .9)
    return n.material


def embers(name, strength, cells):
    """Coals: black crusts with fire between them."""
    n = Nodes(name)
    place = n.node('ShaderNodeTexCoord').outputs['Object']
    cell = n.node('ShaderNodeTexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=place, Scale=cells, Randomness=1.0).outputs[0]
    cloud = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=cells * .7, Detail=4.0).outputs[0]
    heat = n.math('MULTIPLY', n.node('ShaderNodeMapRange', None, Value=cell, _1=.0, _2=.16, _3=1.0, _4=.05).outputs[0],
                  n.node('ShaderNodeMapRange', None, Value=cloud, _1=.3, _2=.68).outputs[0])
    colours = n.node('ShaderNodeValToRGB', None, Fac=heat)
    stops = colours.color_ramp.elements
    stops[0].color, stops[0].position = (.05, .002, 0, 1), 0
    stops[1].color, stops[1].position = (1, .42, .07, 1), 1
    middle = stops.new(.45)
    middle.color = (1, .15, .014, 1)
    n.put(n.surface.inputs['Base Color'], (.01, .008, .007, 1))
    n.put(n.surface.inputs['Emission Color'], colours.outputs[0])
    n.put(n.surface.inputs['Emission Strength'], n.math('MULTIPLY', n.math('ADD', heat, .06), strength))
    return n.material


def glow(name, low, high):
    """The back of a grate: lit by the embers at its foot, darker as it rises."""
    n = Nodes(name)
    place = n.node('ShaderNodeTexCoord').outputs['Object']
    height = n.node('ShaderNodeSeparateXYZ', None, Vector=place).outputs[2]
    heat = n.node('ShaderNodeMapRange', None, Value=height, _1=low, _2=high, _3=1.0, _4=.0).outputs[0]
    cloud = n.node('ShaderNodeTexNoise', None, Vector=place, Scale=6.0, Detail=4.0).outputs[0]
    heat = n.math('MULTIPLY', heat, n.node('ShaderNodeMapRange', None, Value=cloud, _1=.3, _2=.7, _3=.55, _4=1.35).outputs[0])
    n.put(n.surface.inputs['Base Color'], (.02, .012, .01, 1))
    colours = n.node('ShaderNodeValToRGB', None, Fac=heat)
    stops = colours.color_ramp.elements
    stops[0].color, stops[0].position = (.045, .003, .001, 1), .08
    stops[1].color, stops[1].position = (1, .33, .06, 1), 1
    middle = stops.new(.45)
    middle.color = (.62, .075, .01, 1)
    n.put(n.surface.inputs['Emission Color'], colours.outputs[0])
    n.put(n.surface.inputs['Emission Strength'], 1.5)
    return n.material


def emblem(span, size=1024):
    """The banner's paint, up the cloth and across it: a red ground with a gold border and a star over a sword, as shares of gold."""
    y, x = np.mgrid[0:size, 0:size // 2].astype(np.float64)
    u = (x + .5) / (size // 2) * 2 - 1
    v = (y + .5) / size
    gold = np.zeros_like(u)

    def line(distance, half, soft=.012):
        return np.clip((half - distance) / soft + .5, 0, 1)
    # A sword upright on a four-pointed star; v is 0 at the rod and 1 at the point, and a metre up is 1/4 of v.
    tall = 4.0 / .58
    cy = .56
    dv = (v - cy) * tall / 1.35
    u = u / 1.35
    radius = np.hypot(u, dv)
    angle = np.arctan2(dv, u)
    for k in range(4):
        a = angle - k * np.pi / 2
        a = (a + np.pi) % (2 * np.pi) - np.pi
        reach = [.52, 1.35, .52, .8][k]
        along, off = radius * np.cos(a), np.abs(radius * np.sin(a))
        gold = np.maximum(gold, line(off - .125 * np.clip(1 - along / reach, 0, 1), .0) * (along > 0) * (along < reach))
    for k in range(4):
        a = angle - (k + .5) * np.pi / 2
        a = (a + np.pi) % (2 * np.pi) - np.pi
        along, off = radius * np.cos(a), np.abs(radius * np.sin(a))
        gold = np.maximum(gold, line(off - .08 * np.clip(1 - along / .34, 0, 1), .0) * (along > 0) * (along < .34))
    gold = np.maximum(gold, line(np.abs(radius - .27), .018))
    gold = np.maximum(gold, line(np.abs(dv + .62), .03) * (np.abs(u) < .2))
    gold = np.maximum(gold, line(np.abs(u), .022) * (dv > -.98) * (dv < -.6))
    gold = np.maximum(gold, line(np.hypot(u, dv + 1.0) - .045, .0))
    # Two gold lines run down the sides and along the hem to its point: how far a place is inside the cloth's edge, m.
    side = np.abs(u) * 1.35
    wide, down = span['width'] / 2, span['top'] - span['foot']
    hem = (1 - v) * down - span['tail'] * side
    inside = np.minimum((1 - side) * wide, hem * wide / math.hypot(wide, span['tail'])) / wide
    for inset, half in [(.09, .02), (.16, .008)]:
        gold = np.maximum(gold, line(np.abs(inside - inset), half))
    return gold


def cloth(name, span):
    n = Nodes(name)
    gold = emblem(span)
    h, w = gold.shape
    image = bpy.data.images.new('emblem', width=w, height=h, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    pixels = np.ones((h, w, 4), dtype=np.float32)
    pixels[:, :, :3] = gold[:, :, None]
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    uv = n.node('ShaderNodeUVMap', {'uv_map': 'cloth'}).outputs[0]
    share = n.node('ShaderNodeTexImage', {'image': image}, Vector=uv).outputs['Color']
    share = n.node('ShaderNodeSeparateColor', None, Color=share).outputs[0]
    worn = n.node('ShaderNodeTexNoise', None, Vector=uv, Scale=38.0, Detail=6.0, Roughness=.7).outputs[0]
    share = n.math('MULTIPLY', share, n.node('ShaderNodeMapRange', None, Value=worn, _1=.34, _2=.5, _3=.35, _4=1.0).outputs[0])
    weave = n.node('ShaderNodeTexWave', None, Vector=uv, Scale=60.0, Distortion=1.5, Detail=3.0).outputs[1]
    dirt = n.node('ShaderNodeTexNoise', None, Vector=uv, Scale=5.0, Detail=7.0, Roughness=.65).outputs[0]
    dirt = n.node('ShaderNodeMapRange', None, Value=dirt, _1=.32, _2=.66, _3=.35, _4=1.1).outputs[0]
    dirt = n.math('MULTIPLY', dirt, n.node('ShaderNodeMapRange', None, Value=weave, _3=.93, _4=1.0).outputs[0])
    colour = n.mix('MIX', share, (.095, .007, .007, 1), (.62, .45, .21, 1))
    colour = n.mix('MULTIPLY', 1.0, colour, n.node('ShaderNodeCombineColor', None, Red=dirt, Green=dirt, Blue=dirt).outputs[0])
    # A fold's hollow keeps the dark, its crest takes the light.
    fold = n.attribute('shade')
    colour = n.mix('MULTIPLY', 1.0, colour, n.node('ShaderNodeCombineColor', None, Red=fold, Green=fold, Blue=fold).outputs[0])
    n.put(n.surface.inputs['Base Color'], colour)
    n.put(n.surface.inputs['Roughness'], .82)
    n.put(n.surface.inputs['Normal'], n.node('ShaderNodeBump', None, Strength=.3, Distance=.003, Height=share).outputs[0])
    return n.material


def room_materials(banner):
    """The room's materials by name; `banner` is its cloth's span (`room.py`)."""
    return {
        'stone': stone('stone', 'rock_face_03', 1.5, (.14, .144, .147), .12, bump=.05, bright=8, wear=.5, rough=(.08, .55), moss=.8),
        # The low wall's coping: harder and darker, handled until its edges shine.
        'carved': stone('carved', 'rock_face_03', .9, (.15, .148, .145), .15, bump=.03, wear=.35, rough=(.06, .36), moss=1.0, chisel=7.0, hollows=.004, cracks=2.4, bright=10, deep=.75, flakes=.5),
        # What the fires stand in: its faces cut clean, its edges and flakes bright.
        'brazier': stone('brazier', 'rock_face_03', 1.4, (.03, .031, .033), .1, bump=.02, wear=1.0, rough=(.42, .62), moss=.35, chisel=7.0, hollows=.004,
                         cracks=2.0, bright=22, deep=.8, flakes=.6, edges=.01, calm=0, whole=.02, strokes=10.0, stains=.85, rubbed=(1, .8, .56)),
        # The wall within an arch, which the fire before it lights from close by.
        'bay': stone('bay', 'rock_face_03', 1.5, (.14, .144, .147), .12, bump=.055, bright=8, wear=.5, rough=(.6, .75), deep=.5, flakes=.35, calm=.6),
        'mortar': mortar('mortar', (.1, .1, .1)),
        'soot': plain('soot', (.02, .014, .011), rough=.95),
        'iron': plain('iron', (.035, .03, .027), .6, .5),
        'glow': glow('glow', .2, .88),
        'ember': embers('ember', 5.0, 7.0),
        'coal': embers('coal', 7.0, 13.0),
        'cloth': cloth('cloth', banner),
    }

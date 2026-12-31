"""The look of cloth and hide from photographs, whose own colour is left out so that one serves a garment of any colour."""
from functools import cache
from pathlib import Path
import bpy
import numpy as np

FABRICS = Path(__file__).resolve().parents[3] / 'assets/character-lab/fabrics'
# How strongly each fabric's light and dark is drawn, set by eye.
CONTRAST = {'hessian_230': 1, 'fabric_leather_02': 1.6}
# The side a fabric's maps are kept at: the closest a level is seen from shows no more of it.
GRAIN = 512
# How bright a fabric's map is on the whole. A colour is a share of it, and a share is at most 1, so no colour can be brighter.
BRIGHT = .3


def photograph(name):
    """A map of a photographed fabric, its numbers as they are in the file, `GRAIN` across."""
    image = bpy.data.images.load(str(FABRICS / f'{name}_1k.jpg'))
    image.colorspace_settings.name = 'Non-Color'
    image.scale(GRAIN, GRAIN)
    pixels = np.empty(GRAIN * GRAIN * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(-1, 4)


def kept(name, pixels, space):
    """The image `name` with these `pixels`, in place of the one there was wherever that is used."""
    image = bpy.data.images.new(name, width=GRAIN, height=GRAIN)
    image.colorspace_settings.name = space
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    before = bpy.data.images.get(name)
    if before != image:
        before.user_remap(image)
        bpy.data.images.remove(before)
        image.name = name
    return image


@cache
def shade(fabric):
    """A fabric's own light and dark about `BRIGHT`."""
    pixels = photograph(f'{fabric}_diff')
    light = (pixels[:, :3] ** 2.2) @ (.2126, .7152, .0722)
    pixels[:, :3] = (np.clip(BRIGHT * (light / light.mean()) ** CONTRAST[fabric], 0, 1) ** (1 / 2.2))[:, None]
    return kept(f'{fabric} shade', pixels, 'sRGB')


@cache
def creases(fabric):
    return kept(f'{fabric} normals', photograph(f'{fabric}_nor_gl'), 'Non-Color')


def coloured(material, colour, fabric=None, creased=False):
    """Colours `material`: `colour` is one colour, or the name of its corners' colours, each a share of `BRIGHT`.
    `fabric` lends it its light and dark, and, where it is `creased`, its normals too."""
    tree = material.node_tree
    for node in [node for node in tree.nodes if node.type in ('VERTEX_COLOR', 'MIX') or node.name == 'Fabric']:
        tree.nodes.remove(node)
    mix = tree.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1
    light, share = [socket for socket in mix.inputs if socket.type == 'RGBA']
    light.default_value = (BRIGHT, BRIGHT, BRIGHT, 1)
    if isinstance(colour, str):
        corners = tree.nodes.new('ShaderNodeVertexColor')
        corners.layer_name = colour
        tree.links.new(corners.outputs['Color'], share)
    else:
        assert max(colour) <= BRIGHT, f'{material.name} is brighter than a fabric can be'
        share.default_value = (*(c / BRIGHT for c in colour), 1)
    result, = [socket for socket in mix.outputs if socket.type == 'RGBA']
    tree.links.new(result, tree.nodes['Principled BSDF'].inputs['Base Color'])
    if fabric:
        weave = tree.nodes.new('ShaderNodeTexImage')
        weave.name = 'Fabric'
        weave.image = shade(fabric)
        tree.links.new(weave.outputs['Color'], light)
    if creased:
        bump, = [node for node in tree.nodes if node.type == 'NORMAL_MAP']
        bump.inputs['Color'].links[0].from_node.image = creases(fabric)
    return material


def tile(obj, repeat):
    """Lays out the maps of `obj` so that they repeat every `repeat` mm on the whole of it."""
    data = obj.data
    uv = data.uv_layers.active.data
    cloth = 0
    laid = 0
    for face in data.polygons:
        loops = list(face.loop_indices)
        for i, j in zip(loops, loops[1:] + loops[:1]):
            cloth += (data.vertices[data.loops[i].vertex_index].co - data.vertices[data.loops[j].vertex_index].co).length * 1000
            laid += (uv[i].uv - uv[j].uv).length
    for corner in uv:
        corner.uv *= cloth / laid / repeat

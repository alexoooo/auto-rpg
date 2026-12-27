"""What a level's builder hands to the game: maps as PNG and models as glTF."""
import bpy
import numpy as np


def save(out, name, rgb, colour, alpha=None):
    """A map written as `name`.png in the folder `out`: a colour or data, up from its foot."""
    h, w = rgb.shape[:2]
    image = bpy.data.images.new(name, width=w, height=h, alpha=alpha is not None)
    image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0, 1)
    if alpha is not None:
        rgba[:, :, 3] = np.clip(alpha, 0, 1)
    image.pixels.foreach_set(rgba.ravel())
    image.filepath_raw = str(out / f'{name}.png')
    image.file_format = 'PNG'
    image.save()
    bpy.data.images.remove(image)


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


def export(objects, path, normals):
    """`objects` as one glTF file at `path`, `normals` and corner colours with them where the game lights them."""
    rounded(objects)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        o.data.materials.clear()
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True, export_yup=True,
                              export_normals=normals, export_texcoords=True, export_materials='NONE',
                              export_vertex_color='ACTIVE' if normals else 'NONE')

"""
Blender 4.5 LTS: --background --factory-startup --python-exit-code 1 --python scripts/dungeon/build-kit.py

The Random Crypt's kit, the same each time from the same seeds: `kit.glb`, a mesh `<piece>__<material>` to each material of a
piece. A plan (`src/game/dungeon/crypt-plan.ts`) sets the pieces out, a wall's to a cell of rock a metre square and looking
along z; a furnishing keeps within the solid it stands for (`CRYPT_FURNITURE`, `src/game/environment/furniture.ts`).
"""
import math
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts/dungeon'), str(ROOT / 'scripts/forge')]
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from deliver import export  # noqa: E402
from floor import Sheet, area, clump, split  # noqa: E402
import masonry as m  # noqa: E402
from scene import cycles  # noqa: E402
from stone import Panel, Piece, block  # noqa: E402
from surface import dress, sawn, sheltered  # noqa: E402

OUT = ROOT / 'assets/art/environment/crypt-kit'
# A wall's face, toward the floor, its back and what stands free. The model is built with z turned the other way, as Blender's
# right-handed axes want it.
FRONT, BACK, FREE = Panel(0, -.5), Panel(180, -.5), Panel(0, 0)
FURNITURE = {**m.CUTSTONE, 'keep': 'flrtbk', 'mat': 'tomb'}
TIMBER = {'step': .3, 'edge': .008, 'chip': .012, 'rough': .004, 'cuts': 1, 'rim': .012, 'keep': 'flrtbk', 'mat': 'wood', 'shade': (.6, .95)}
IRON = {'step': .3, 'edge': .005, 'chip': .004, 'rough': .002, 'cuts': 0, 'rim': .006, 'keep': 'flrtbk', 'mat': 'iron', 'shade': (.7, .9)}
# How high the plan's fires burn in a niche, m, and how far before a wall's face the ones on a wall do (`CRYPT_TORCH`).
NICHE_FIRE, WALL_FIRE = 1.55, .15


# How far to either side a wall's stones run, m: they meet the next piece's.
EDGE = .503


class Module:
    """One piece of the kit: a `Piece` to each material, made as it is asked for."""

    def __init__(self, name):
        self.name, self.parts, self.sheets = name, {}, {}

    def __getitem__(self, material):
        return self.parts.setdefault(material, Piece(f'{self.name}__{material}'))

    def sheet(self, material):
        return self.sheets.setdefault(material, Sheet(f'{self.name}__{material}'))


def earth(kit, x0, x1, z0, z1):
    """What is seen between stones that lie on the ground: dark earth."""
    ring = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    kit.sheet('earth').add([(x, m.BED, z) for x, z in ring], [(0, 1, 0)] * 4, [(.25, .24, .22)] * 4, ring, [(0, 1, 2, 3)])


def rock(kit, half, rng, ends=None):
    """What every stretch of wall `half` m to either side has: its plinth, its top, and its back and ends, plainly laid."""
    stone = kit['wall']
    a, b = ends or (-half, half)
    # Under its foot and its ends, whose stones are round, and banked up against its foot, where the paving's edge is broken.
    earth(kit, a - .1, b + .1, -.55, .42)
    bank = [(a, m.BED, .62), (b, m.BED, .62), (b, -.004, .49), (a, -.004, .49)]
    kit.sheet('earth').add(bank, [(0, 1, 0)] * 4, [(.25, .24, .22)] * 4, [(x, z) for x, _, z in bank], [(0, 1, 2, 3)])
    m.plinth(stone, FRONT, a - EDGE + .5, b + EDGE - .5, rng)
    m.coping(stone, FRONT, -half, half, rng)
    m.outside(stone, BACK, -half, half, rng)
    # Mortar behind the joint with the next piece.
    for s0, s1 in [(a, a + .06), (b - .06, b)]:
        m.core(stone, FRONT, s0 + .0015, s1 - .0015, m.CUT, m.COPING, m.FACE + .03, .6)
    # Its ends are its cell's own, for where the wall beside it is cut away (`CUTAWAY.through`).
    for turn in (-90, 90):
        side = Panel(turn, -half)
        way = math.copysign(1, -turn)
        # Short of the back's own stones, which stand in from the cell's edge.
        m.courses(stone, side, *sorted((way * (m.DADO - .47), way * .44)), 0, m.LEDGE, 0, rng, **m.PLAIN)
        # Behind the wall's own stones, so that no edge of it shows in the joint between two pieces.
        m.end(stone, side, *sorted((way * (m.FACE - .46), way * .44)), .006, rng)
        # What is seen between its stones and those of the back, and between that and a wall that meets it.
        m.core(stone, side, *sorted((way * .2, way * .5)), m.CUT, m.TOP - .04, .26, .6)


def wall(kit, rng):
    rock(kit, .5, rng)
    m.wall(kit['wall'], FRONT, -EDGE, EDGE, rng)


def corner(side):
    """A wall that another meets on its `side`: it runs on behind that one, and the left one of the two roofs the corner."""
    def build(kit, rng):
        ends = sorted((side * .8, -side * .5))
        rock(kit, .5, rng, ends)
        m.wall(kit['wall'], FRONT, *sorted((side * .8, -side * EDGE)), rng)
        if side < 0:
            m.coping(kit['wall'], FRONT, -1.5, -.5, rng)
            m.ledge(kit['wall'], FRONT, -1.5, -.5, 0, rng)
            m.outside(kit['wall'], BACK, .5, 1.5, rng)
            m.outside(kit['wall'], Panel(90, -1.5), -.5, .5, rng)
    return build


def pier(kit, rng):
    rock(kit, .5, rng)
    m.pier(kit['wall'], FRONT, -.27, .27, rng)
    for a, b in [(-EDGE, -.27 + m.BEHIND), (.27 - m.BEHIND, EDGE)]:
        m.wall(kit['wall'], FRONT, a, b, rng)
    # Its shaft is narrower than its base and stands clear of them.
    m.core(kit['wall'], FRONT, -.3, .3, m.CUT, m.TOP - .04, m.FACE + .1, .4)


def panel(kit, rng):
    """A wall with a memorial let into it: a tablet in a frame, and a cross on it."""
    wall(kit, rng)
    stone = kit['wall']

    def bar(a, b, c, d, front, **how):
        block(stone, FRONT, (a, b, front), (c, d, .3), rng, deep=.12, **{**m.CUTSTONE, 'chip': .014, 'rough': .006, 'shade': (.7, .95), **how})
    bar(-.3, .96, .3, 2.16, .1, shade=(.45, .55))
    for a, b, c, d in [(-.36, .9, .36, .99), (-.36, 2.13, .36, 2.23), (-.36, .99, -.27, 2.13), (.27, .99, .36, 2.13)]:
        bar(a, b, c, d, .05)
    bar(-.04, 1.15, .04, 1.98, .075)
    for a, b in [(-.17, -.045), (.045, .17)]:
        bar(a, 1.68, b, 1.76, .075)


def repair(kit, rng):
    """A wall patched with whatever stone was to hand."""
    rock(kit, .5, rng)
    stone = kit['wall']
    m.core(stone, FRONT, -.5, .5, m.LEDGE, m.TOP - .04, m.FACE + .1)
    y = m.LEDGE
    for high in (.17, .24, .15, .3, .2, .16, .28, .19):
        m.courses(stone, FRONT, -EDGE, EDGE, y, y + high, m.FACE - .05, rng, long=(.2, .6), push=.07, cuts=4)
        y += high
    m.courses(stone, FRONT, -EDGE, EDGE, y, m.COPING, m.FACE - .03, rng)


def niche(kit, rng):
    rock(kit, 1.5, rng)
    stone = kit['wall']
    m.arch(stone, FRONT, 0, rng)
    reach = m.ARCH + m.RING
    for a, b in [(-1.5, -reach), (reach, 1.5)]:
        m.pier(stone, FRONT, a, b, rng)
    m.stones(stone, FRONT, [(way * rng.uniform(.38, .66), m.LEDGE + .005, rng.uniform(.25, .6), rng.uniform(.08, .2)) for way in (-1, -1, 1, 1)], rng)


def portal(kit, rng):
    m.lintel(kit['wall'], FRONT, -1.5, 1.5, 2.5, rng)


def roots(kit, rng):
    """Roots that have come through under the coping and hang."""
    for i in range(3):
        s, low = (i - 1) * .16, rng.uniform(.9, 1.7)
        line = [(s + rng.uniform(-.06, .06) * k, 2.58 - (2.58 - low) * k / 5, .03 if k else .2) for k in range(6)]
        m.root(kit['root'], FRONT, line, .05 - .006 * i, rng)
        fork = line[2 + i % 2]
        m.root(kit['root'], FRONT, [fork, (fork[0] + .16 * (i - 1) + .05, fork[1] - .3, .03), (fork[0] + .2 * (i - 1) + .09, fork[1] - .7, .03)], .026, rng)


def slabs(width, depth, joints, *, broken=0, cracked=0):
    """Paving of `width` by `depth` m, cut at `joints`: rows (from, to) in z, each with where in x it is cut; `broken` slabs are split."""
    def build(kit, rng):
        sheet, moss = kit.sheet('floor'), kit.sheet('moss')
        outlines = []
        for z0, z1, *cuts in joints:
            line = [-width / 2, *cuts, width / 2]
            outlines += [[(a + m.GAP, z0 + m.GAP), (b - m.GAP, z0 + m.GAP), (b - m.GAP, z1 - m.GAP), (a + m.GAP, z1 - m.GAP)] for a, b in zip(line, line[1:])]
        # Each with the slab it was before it broke.
        outlines = [(one, one) for one in outlines]
        for _ in range(broken):
            outlines.sort(key=lambda pair: area(pair[0]))
            one, whole = outlines[-1]
            halves = None
            while not halves:
                halves = split(one, rng, .02)
            outlines[-1:] = [(half, whole) for half in halves]
        for outline, whole in outlines:
            m.pave(sheet, moss, outline, rng, lambda p: np.ones(len(p)), lambda p: np.full(len(p), -.1), cracked, whole)
        earth(kit, -width / 2, width / 2, -depth / 2, depth / 2)
    return build


def scatter(kit, rng):
    """Broken bits of stone and moss on a floor."""
    m.stones(kit['wall'], FREE, [(rng.uniform(-.4, .4), 0, rng.uniform(-.4, .4), rng.uniform(.03, .12)) for _ in range(7)], rng)
    for _ in range(5):
        clump(kit.sheet('moss'), (rng.uniform(-.4, .4), rng.uniform(-.4, .4)), rng.choice([(1, 0), (0, 1)]), rng.uniform(.15, .4), .003, rng, 1)


def floor_roots(kit, rng):
    for j in range(2):
        z = .33 - j * .28
        line = [(-.47, .004, z), (-.2, .004, z - .24), (.1, .004, z - .4), (.45, .004, z - .58)]
        m.tube(kit['root'], line, [.012, .01, .008, .004], 'root', 6, .7)
        m.tube(kit['root'], [line[1], (-.04, .004, .2 - j * .1), (.23, .004, .4 - j * .1)], [.008, .006, .003], 'root', 5, .7)


def column(kit, rng):
    stone = kit['tomb']
    at = Panel(0, 0)

    def drum(half, y0, y1, turn=0, **how):
        block(stone, Panel(turn, 0) if turn else at, (-half, y0 + .003, -half), (half, y1 - .003, half), rng, **{**FURNITURE, 'shade': (.65, .95), **how})
    drum(.4, 0, .19, cuts=4, chip=.05)
    drum(.35, .19, .3, edge=.03)
    for i, (half, turn) in enumerate([(.25, 0), (.24, 3), (.246, -1), (.238, -3), (.244, 2), (.24, -2)]):
        drum(half, .3 + i * .325, .625 + i * .325, turn, edge=.03)
    drum(.32, 2.25, 2.4, edge=.04)
    drum(.4, 2.4, 2.64, cuts=4, chip=.05)


def altar(kit, rng):
    stone = kit['tomb']

    def slab(half, y0, y1, deep, **how):
        block(stone, FREE, (-half, y0, -deep), (half, y1, deep), rng, **{**FURNITURE, 'shade': (.7, .95), **how})
    slab(1.18, 0, .16, .53, cuts=4, chip=.05)
    slab(1.05, .16, .25, .45, edge=.03)
    slab(.96, .25, .82, .39)
    slab(1.07, .82, .9, .47, edge=.03)
    slab(1.19, .9, 1.04, .54, cuts=3, chip=.04)
    for side in (-1, 1):
        for s in (-.66, 0, .66):
            for a, b, c, d in [(-.24, .3, .24, .35), (-.24, .73, .24, .78), (-.24, .35, -.19, .73), (.19, .35, .24, .73), (-.02, .38, .02, .7), (-.1, .55, .1, .59)]:
                block(stone, FREE, (s + a, b, side * .4 - .03), (s + c, d, side * .4 + .03), rng, **{**FURNITURE, 'edge': .006, 'chip': .008, 'rough': .003, 'cuts': 0, 'rim': .008, 'shade': (.75, .95)})


def cluster(kit, rng):
    """Stones fallen from a vault, roots grown over them."""
    for x, z, w, d, h in [(-.35, .15, .9, .9, .5), (.42, -.1, .7, 1.05, .36), (-.15, -.45, .7, .42, .25)]:
        block(kit['tomb'], FREE, (x - w / 2, 0, z - d / 2), (x + w / 2, h, z + d / 2), rng, **{**FURNITURE, **m.ROUGH, 'step': .12, 'cuts': 9, 'chip': .08, 'shade': (.55, .8)})
    for x in (-.5, -.1, .3):
        m.tube(kit['root'], [(x, .06, .62), (x + .06, .46, .3), (x + .12, .5, .1), (x + .2, .4, -.3), (x + .1, .06, -.62)], [.04, .038, .034, .03, .02], 'root', 6, .75)


def bench(kit, rng):
    wood, iron = kit['wood'], kit['iron']
    for s in (-.6, .6):
        block(wood, FREE, (s - .08, 0, -.2), (s + .08, .46, .2), rng, **TIMBER)
    block(wood, FREE, (-.66, .14, -.05), (.66, .23, .05), rng, **TIMBER)
    for d in (-.18, 0, .18):
        block(wood, FREE, (-.85, .44, d - .086), (.85, .57 + rng.uniform(0, .015), d + .086), rng, **TIMBER)
        for s in (-.6, .6):
            block(iron, FREE, (s - .014, .57, d - .014), (s + .014, .592, d + .014), rng, **IRON)


def rack(kit, rng):
    wood, iron = kit['wood'], kit['iron']
    for s in (-.78, .78):
        block(wood, FREE, (s - .065, 0, -.09), (s + .065, 1.84, .09), rng, **TIMBER)
        block(wood, FREE, (s - .11, 0, -.29), (s + .11, .09, .29), rng, **TIMBER)
        block(iron, FREE, (s - .08, 1.82, -.11), (s + .08, 1.88, .11), rng, **IRON)
    for y in (.3, 1.5):
        block(wood, FREE, (-.89, y - .06, -.1), (.89, y + .06, .1), rng, **TIMBER)
        for s in (-.78, .78):
            block(iron, FREE, (s - .072, y - .09, -.125), (s + .072, y + .09, -.09), rng, **IRON)
    for s in (-.45, 0, .45):
        # A sword hung point up.
        for (a, b), (c, d), deep in [((-.024, .52), (.024, 1.62), .01), ((-.13, .47), (.13, .52), .02), ((-.017, .27), (.017, .47), .017), ((-.035, .21), (.035, .27), .025)]:
            block(iron, FREE, (s + a, b, -.16 - deep), (s + c, d, -.16 + deep), rng, **IRON)


def banner(kit, rng):
    """A cloth on a rod, its foot cut to a point, with a sword and cross stitched on it: it hangs clear of the stones of a wall that ends beside it."""
    m.tube(kit['iron'], [(-.66, 2.45, -.515), (0, 2.45, -.515), (.66, 2.45, -.515)], .022, 'iron', 8, .8)
    across, down = 24, 16

    def fold(x, y):
        return -.522 - .014 * math.sin(x * 17) * min(1, (2.45 - y) * 3) - .006 * math.sin(y * 5 + x * 11)
    places = []
    for j in range(down + 1):
        for i in range(across + 1):
            x = -.55 + 1.1 * i / across
            foot = 1.05 - .28 * (1 - abs(x) / .55) + .012 * math.sin(i * 2.8)
            y = 2.45 - (2.45 - foot) * j / down
            places.append((x, y, fold(x, y)))
    faces = [(a, a + 1, a + across + 2, a + across + 1) for j in range(down) for a in range(j * (across + 1), j * (across + 1) + across)]
    kit['cloth'].add(places, faces, .9, 0, 'cloth', [(x / 1.35, y / 1.35) for x, y, _ in places])
    # Stitched along its hem, and a sword over a bar.
    hem = [(-.47, 2.36), (-.47, 1.2), (0, .92), (.47, 1.2), (.47, 2.36)]
    for corners, wide in [(hem, .008), ([(0, 2.2), (0, 1.2)], .018), ([(-.2, 1.96), (.2, 1.96)], .018), ([(-.09, 2.2), (.09, 2.2)], .012)]:
        line = [(x0 + (x1 - x0) * k / 12, y0 + (y1 - y0) * k / 12) for (x0, y0), (x1, y1) in zip(corners, corners[1:]) for k in range(12)] + [corners[-1]]
        m.tube(kit['thread'], [(x, y, fold(x, y) - .006) for x, y in line], wide, 'thread', 4, .9)


def standing(kit, rng):
    m.basket(kit['iron'], kit['ember'], NICHE_FIRE - m.LEDGE, rng)


def hung(kit, rng):
    m.bracket(kit['iron'], kit['ember'], WALL_FIRE + m.PIER, rng)


MODULES = {
    'wall': wall, 'corner-left': corner(-1), 'corner-right': corner(1), 'wall-pier': pier, 'wall-panel': panel, 'wall-repair': repair,
    'niche': niche, 'portal': portal, 'roots': roots, 'floor-roots': floor_roots, 'scatter': scatter,
    'paving0': slabs(1, 1, [(-.5, .5)]), 'paving1': slabs(1, 1, [(-.5, .5)], cracked=1),
    'paving2': slabs(1, 1, [(-.5, .06), (.06, .5)]), 'paving3': slabs(1, 1, [(-.5, .5)]),
    'slabs-long': slabs(2, 1, [(-.5, .5, .12)]), 'slabs-large': slabs(2, 2, [(-1, .08, -.18), (.08, 1, .22)]),
    'slabs-broken': slabs(2, 2, [(-1, .08, -.18), (.08, 1, .22)], broken=3), 'slabs-fractured': slabs(1, 1, [(-.5, .5)], broken=2),
    'column': column, 'altar': altar, 'cluster': cluster, 'bench': bench, 'rack': rack, 'banner': banner,
    'basket': standing, 'bracket': hung,
}
# How each material is dressed (`dress`), and the ones no shade is baked into: what glows, and cloth, whose stitches would lie in its shade.
DRESSED = {'wall': {'worn': 1.7, 'tone': lambda _: .74}, 'tomb': {'worn': .25}, 'ember': {'worn': 0, 'hue': (1, .3, .06), 'tone': m.ember},
           'wood': {'worn': 0, 'place': sawn}, 'cloth': {'worn': 0, 'place': lambda flat, _: flat}}
OPEN = ('ember', 'cloth', 'thread')


def tombstone(kit, rng):
    m.tomb(kit['tomb'], (0, 0), rng)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.mkdir(parents=True, exist_ok=True)
    materials = {name: bpy.data.materials.new(name) for name in ('stone', 'tomb', 'root', 'iron', 'ember', 'wood', 'cloth', 'thread')}
    lit, paved = [], []
    for i, (name, build) in enumerate({**MODULES, 'tomb': tombstone}.items()):
        kit = Module(name)
        build(kit, random.Random(f'crypt {name}'))
        for material, piece in kit.parts.items():
            o = piece.build(materials)
            # Out of the others' shade while it is measured.
            o.location = (i * 8, 0, 0)
            lit.append((material, o))
        paved += [sheet.build() for sheet in kit.sheets.values() if sheet.places]
    cycles(48)
    openness = sheltered([o for _, o in lit], .5, 48, m.LEDGE)
    for material, o in lit:
        dress(o, 1 if material in OPEN else openness[o.name], **DRESSED.get(material, {'worn': 0}))
        o.location = (0, 0, 0)
        if 'sharp_face' in o.data.attributes:
            o.data.attributes.remove(o.data.attributes['sharp_face'])
    export([*(o for _, o in lit), *paved], OUT / 'kit.glb', True)
    for o in [*(o for _, o in lit), *paved]:
        print(o.name, len(o.data.vertices), 'corners', len(o.data.polygons), 'faces')


main()

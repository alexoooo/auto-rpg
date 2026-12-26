"""
Blender 4.5 LTS: --background --factory-startup --python-exit-code 1 --python scripts/dungeon/build-reference.py

The Rootbound Crypt's chamber, the same each time from the same seeds: `chamber.glb`, a mesh to a material, in the game's own
metres. Its room is `referenceChamber`'s (`src/game/dungeon/reference.ts`): a floor from 3.5 to 15.5 m in x and 4.5 to 13.5 m in
z, a door in the wall beyond it and a passage on either side.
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
from floor import Sheet  # noqa: E402
import masonry as m  # noqa: E402
from scene import cycles  # noqa: E402
from stone import Panel, Piece, noise, ramp  # noqa: E402
from surface import SPAN, cut, dress, sheltered  # noqa: E402

OUT = ROOT / 'assets/art/environment/dungeon-reference'
WEST, EAST, SOUTH, NORTH = 3.5, 15.5, 4.5, 13.5
# The passages' walls, and how far each passage goes.
DOOR = (7.5, 10.5)
BEGIN, END = 1.5, 18.5
TOMB = (12.8, 6.6)
# How high its fires burn, m, and where, their z turned (`REFERENCE_TORCHES`).
FIRE = 1.45
FIRES = [(3.2, -9, FIRE), (12.4, -13.8, FIRE)]


class Wall:
    """
    A wall that floor lies before, laid by its own length along x or z. The model is built with z turned the other way, as
    Blender's right-handed axes want it, so a wall that looks along z changes places with its opposite.
    """

    def __init__(self, side, at):
        turn, radius, self.sign = {'west': (-90, -at, -1), 'east': (90, at, 1), 'north': (180, at, -1), 'south': (0, -at, 1)}[side]
        self.panel = Panel(turn, radius)
        # The same wall from behind.
        self.back = Panel(turn + 180, -radius - m.THICK)

    def lay(self, build, piece, a, b, *rest):
        build(piece, self.panel, *sorted((self.sign * a, self.sign * b)), *rest)

    def behind(self, piece, a, b, rng):
        m.outside(piece, self.back, *sorted((-self.sign * a, -self.sign * b)), rng, .12)


def arcade(piece, wall, a, b, arches, rng, broken=None):
    """A wall from `a` to `b`: a niche about each of `arches`, piers in what is left between them, and a `broken` stretch (from, to)."""
    reach = m.ARCH + m.RING
    gaps, at = [], a
    for centre in arches:
        gaps.append((at, centre - reach))
        m.arch(piece, wall.panel, wall.sign * centre, rng)
        at = centre + reach
    gaps += [(at, broken[0]), (broken[1], b)] if broken else [(at, b)]
    for low, high in gaps:
        if high - low > .1:
            wall.lay(m.pier, piece, low, high, rng)
    if broken:
        wall.lay(m.breach, piece, broken[0] - .03, broken[1] + .03, rng)
        wall.lay(m.plinth, piece, a, broken[0], rng)
        wall.lay(m.plinth, piece, broken[1], b, rng)
    else:
        wall.lay(m.plinth, piece, a, b, rng)


def shell(piece, ends, root, rng):
    west, east, north, south = Wall('west', WEST), Wall('east', EAST), Wall('north', NORTH), Wall('south', SOUTH)
    for wall in (west, east):
        # Two walls that meet run on, each behind the other.
        arcade(piece, wall, SOUTH - .3, NORTH + .3, (6, 9, 12), rng)
        wall.lay(m.coping, piece, SOUTH, NORTH, rng)
        wall.behind(piece, SOUTH - .96, NORTH + .96, rng)
    for wall in (north, south):
        arcade(piece, wall, WEST - .3, DOOR[0], (5.5,), rng)
        arcade(piece, wall, DOOR[1], EAST + .3, (12.4,), rng, (13.85, EAST - .25))
        # The corners of the rock are the longer walls'.
        for a, b in [(WEST - 1, DOOR[0]), (DOOR[1], EAST + 1)]:
            wall.lay(m.coping, piece, a, b, rng)
        # The back stops short of the passage, whose own sides stand back from the corner.
        wall.behind(piece, WEST - .96, DOOR[0] - m.FACE, rng)
        wall.behind(piece, DOOR[1] + m.FACE, EAST + .96, rng)
        for a, b in [(WEST - 1, WEST), (EAST, EAST + 1)]:
            wall.lay(m.ledge, piece, a, b, 0, rng)
    # Each wall ends at the corner, a little into the room, so that the cut that takes the wall beside it (`REFERENCE_CHAMBER` in
    # `reference-look.ts`) leaves it whole.
    inset = .0505
    for low in (SOUTH - .96, NORTH + .03):
        Wall('east', WEST + inset).lay(m.end, ends, low, low + .93, 0, rng)
        Wall('west', EAST - inset).lay(m.end, ends, low, low + .93, 0, rng)
    for low in (WEST - .96, EAST + .03):
        Wall('north', SOUTH + inset).lay(m.end, ends, low, low + .93, 0, rng)
        Wall('south', NORTH - inset).lay(m.end, ends, low, low + .93, 0, rng)
    # The doorway's stones, and an open arch of the same over the way in.
    north.lay(m.lintel, piece, *DOOR, 2.5, rng)
    for near, far, end in [(NORTH, END, 'north'), (SOUTH, BEGIN, 'south')]:
        for side, at in [('west', DOOR[0]), ('east', DOOR[1])]:
            wall = Wall(side, at)
            a, b = sorted((near, far))
            beyond = (near + 1, far + 1) if far > near else (far - 1, near - 1)
            # It runs on behind the wall at the passage's end.
            on = (a, b + .3) if far > near else (a - .3, b)
            wall.lay(m.plinth, piece, *on, rng)
            wall.lay(m.wall, piece, *on, rng)
            wall.lay(m.coping, piece, *beyond, rng)
            wall.behind(piece, *((near + 1 - m.FACE, far + .96) if far > near else (far - .96, near - 1 + m.FACE)), rng)
        wall = Wall(end, far)
        for build in (m.plinth, m.wall, m.coping):
            wall.lay(build, piece, DOOR[0] - .3, DOOR[1] + .3, rng)
        wall.behind(piece, DOOR[0] - .96, DOOR[1] + .96, rng)
        for a, b in [(DOOR[0] - 1, DOOR[0]), (DOOR[1], DOOR[1] + 1)]:
            wall.lay(m.ledge, piece, a, b, 0, rng)
    hanging(root, west, (7.32, 10.72), rng)
    hanging(root, north, (4.02, 13.75), rng)


def hanging(piece, wall, places, rng):
    """Roots that have come through under the coping and hang down the wall's piers."""
    for place in places:
        for i in range(3):
            s = wall.sign * place + (i - 1) * .1
            low = rng.uniform(.7, 1.5)
            line = [(s + rng.uniform(-.06, .06) * k, m.COPING + .05 - (m.COPING + .05 - low) * k / 5, .03 if k else .12) for k in range(6)]
            m.root(piece, wall.panel, line, .045 - .008 * i, rng)
            fork = line[2 + i % 2]
            m.root(piece, wall.panel, [fork, (fork[0] + .16 * (i - 1) + .05, fork[1] - .3, .03), (fork[0] + .2 * (i - 1) + .09, fork[1] - .75, .03)], .028, rng)


def litter(piece, rng):
    """Broken stones on the niches' ledges."""
    for side, at, arches in [('west', WEST, (6, 9, 12)), ('east', EAST, (6, 9, 12)), ('north', NORTH, (5.5, 12.4)), ('south', SOUTH, (5.5, 12.4))]:
        wall = Wall(side, at)
        for centre in arches:
            m.stones(piece, wall.panel, [(wall.sign * centre + way * rng.uniform(.38, .66), m.LEDGE + .005, rng.uniform(.2, .6), rng.uniform(.08, .2))
                                         for way in (-1, 1) for _ in range(rng.randrange(1, 4))], rng)


def fallen(rng):
    """What rolled out of the breaches (`shell`) onto the paving, and what broke off it, the less the farther: (x, z turned, size) of each."""
    found = []
    for side, way in [(-NORTH, 1), (-SOUTH, -1)]:
        for size in [.5, .42, .36, .3, .24, .2, .2, .17, .15, .15, *(rng.uniform(.05, .14) for _ in range(18)), *(rng.uniform(.02, .04) for _ in range(40))]:
            for _ in range(40):
                x, z = rng.gauss(14.5, .55), side + way * (.08 + size / 2 + rng.random() ** 1.5 * (1.5 - 2 * size))
                if WEST + size < x < EAST - size and all(math.hypot(x - a, z - b) > .62 * (size + c) for a, b, c in found):
                    found.append((x, z, size))
                    break
    return found


def to_wall(p):
    """How far a place on the floor, its z turned, is from the nearest wall, m."""
    x, z = p[:, 0], -p[:, 1]
    room = np.minimum(np.minimum(x - WEST, EAST - x), np.minimum(z - SOUTH, NORTH - z))
    passage = np.minimum(np.minimum(x - DOOR[0], DOOR[1] - x), np.minimum(z - BEGIN, END - z))
    return np.maximum(np.maximum(room, passage), 0)


def shelter(p, stones):
    """How much light reaches the floor: less along a wall, at the tomb's foot and under the edge of each of the `stones` that lie on it (`fallen`)."""
    tomb = np.hypot(np.maximum(np.abs(p[:, 0] - TOMB[0]) - 1.25, 0), np.maximum(np.abs(-p[:, 1] - TOMB[1]) - .575, 0))
    light = (.45 + .55 * ramp(to_wall(p), 0, .45)) * (.5 + .5 * ramp(tomb, 0, .4))
    for x, z, size in stones:
        light = light * (.3 + .7 * ramp(np.hypot(p[:, 0] - x, p[:, 1] - z), .35 * size, .95 * size))
    return light


def ground(rng, stones):
    slabs, moss, earth = Sheet('reference.floor'), Sheet('reference.moss'), Sheet('reference.earth')
    damp = lambda p: .5 - .8 * ramp(to_wall(p), .2, 2.2)  # noqa: E731
    for x0, x1, z0, z1 in [(WEST, EAST, SOUTH, NORTH), (*DOOR, BEGIN, SOUTH), (*DOOR, NORTH, END)]:
        m.lay_floor(slabs, moss, x0 - .06, x1 + .06, -z1 - .06, -z0 + .06, rng, lambda p: shelter(p, stones), damp)
        # The earth in the joints lies here deeper and there nearly level with the stones.
        xs, zs = np.arange(x0 - .3, x1 + .4, .14), np.arange(-z1 - .3, -z0 + .4, .14)
        at = np.array([(x, 0, z) for z in zs for x in xs])
        wide = len(xs)
        light = .06 + .14 * noise(at, 5, 81)
        earth.add([(x, m.BED - .014 * n, z) for (x, _, z), n in zip(at, noise(at, 2.2, 80))], [(0, 1, 0)] * len(at),
                  [(v, .92 * v, .78 * v) for v in light], [(x, -z) for x, _, z in at],
                  [(i, i + 1, i + 1 + wide, i + wide) for i in range(len(at) - wide) if (i + 1) % wide])
    return [sheet.build() for sheet in (slabs, moss, earth)]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    OUT.mkdir(parents=True, exist_ok=True)
    rng = random.Random(271828)
    pieces = {name: Piece(name) for name in ('reference.wall', 'ends', 'reference.tomb', 'reference.root', 'fallen', 'basket__iron', 'basket__ember')}
    shell(pieces['reference.wall'], pieces['ends'], pieces['reference.root'], rng)
    litter(pieces['reference.wall'], rng)
    m.tomb(pieces['reference.tomb'], (TOMB[0], -TOMB[1]), rng)
    m.basket(pieces['basket__iron'], pieces['basket__ember'], FIRE - m.LEDGE, rng)
    loose = fallen(rng)
    m.stones(pieces['fallen'], Panel(0, 0), [(x, -.006, z, size) for x, z, size in loose], rng, shade=(.5, .8), tall=(.09, .16), lean=.05)
    names = ('stone', 'tomb', 'root', 'iron', 'ember')
    materials = {name: bpy.data.materials.new(name) for name in names}
    made = {name: piece.build(materials) for name, piece in pieces.items()}
    paved = ground(random.Random(57721), loose)
    cycles(48)
    stone = [made[name] for name in ('reference.wall', 'reference.tomb', 'reference.root', 'fallen')]
    fire = [made[name] for name in ('basket__iron', 'basket__ember')]
    for o in fire:
        o.location = (0, 0, 40)
    openness = sheltered(stone + fire, .5, 48, m.LEDGE)
    dress(made['reference.wall'], openness['reference.wall'], worn=.55, tone=lambda places: m.sooted(places, FIRES))
    # A wall's end is seen only where the wall that hides it is cut away, and lit as if that one were not there.
    dress(made['ends'], .8, worn=.5)
    bpy.ops.object.select_all(action='DESELECT')
    made.pop('ends').select_set(True)
    made['reference.wall'].select_set(True)
    bpy.context.view_layer.objects.active = made['reference.wall']
    bpy.ops.object.join()
    # Of the floor's stone.
    broken = made.pop('fallen')
    dress(broken, np.maximum(openness['fallen'], .55), worn=.4, place=lambda flat, patch: cut(flat, patch) * SPAN)
    broken.data.materials.clear()
    bpy.ops.object.select_all(action='DESELECT')
    broken.select_set(True)
    paved[0].select_set(True)
    bpy.context.view_layer.objects.active = paved[0]
    bpy.ops.object.join()
    dress(made['reference.tomb'], openness['reference.tomb'], worn=.25)
    dress(made['reference.root'], openness['reference.root'], worn=0)
    dress(made['basket__iron'], openness['basket__iron'], worn=0)
    dress(made['basket__ember'], 1, worn=0, hue=(1, .3, .06), tone=m.ember)
    for o in fire:
        o.location = (0, 0, 0)
    for o in made.values():
        for name in ('sharp_edge', 'sharp_face'):
            if name in o.data.attributes and name == 'sharp_face':
                o.data.attributes.remove(o.data.attributes[name])
    export([*made.values(), *paved], OUT / 'chamber.glb', True)
    for o in [*made.values(), *paved]:
        print(o.name, len(o.data.vertices), 'corners', len(o.data.polygons), 'faces')


main()

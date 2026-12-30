import type { Pick } from "../draws.ts";

/** What a cell is that belongs to no area. */
export const ROCK = -1;

/** **The areas of a building before they are joined**: each cell of a square map is of one area, by its number, or is rock. */
export interface Areas {
  readonly size: number;
  readonly count: number;
  readonly of: Int8Array;
}

/** The inclusive bounds of a box of cells. */
export interface Box {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

/** Rock kept outside every building, cells: room for the way out and for what is drawn behind a wall. */
export const MARGIN = 6;

export function noAreas(side: number, count: number): Areas {
  const size = side + 2 * MARGIN;
  return { size, count, of: new Int8Array(size * size).fill(ROCK) };
}

const long = (from: number, to: number): number => to - from + 1;

/** The box cut in two across its longer side by a wall one cell thick, each part at least `least` cells deep; null
 * where it is too short. */
function halved(box: Box, least: number, pick: Pick): readonly [Box, Box] | null {
  const { x0, z0, x1, z1 } = box;
  const alongX = long(x0, x1) >= long(z0, z1);
  const places = (alongX ? long(x0, x1) : long(z0, z1)) - 2 * least;
  if (places < 1) return null;
  const wall = (alongX ? x0 : z0) + least + pick(places);
  return alongX
    ? [{ x0, z0, x1: wall - 1, z1 }, { x0: wall + 1, z0, x1, z1 }]
    : [{ x0, z0, x1, z1: wall - 1 }, { x0, z0: wall + 1, x1, z1 }];
}

/** A square of `side` cells inside the margin, cut into `count` boxes or as many as fit: the largest is cut each time. */
export function boxes(side: number, count: number, least: number, pick: Pick): Box[] {
  const made: Box[] = [{ x0: MARGIN, z0: MARGIN, x1: MARGIN + side - 1, z1: MARGIN + side - 1 }];
  const cells = ({ x0, z0, x1, z1 }: Box) => long(x0, x1) * long(z0, z1);
  while (made.length < count) {
    made.sort((a, b) => cells(b) - cells(a));
    const at = made.findIndex(box => Math.max(long(box.x0, box.x1), long(box.z0, box.z1)) > 2 * least);
    if (at < 0) break;
    made.splice(at, 1, ...halved(made[at], least, pick)!);
  }
  return made;
}

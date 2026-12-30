import type { Pick } from "../draws.ts";
import { boxes, noAreas, type Areas, type Box } from "./areas.ts";

/** Set by eye. `side` and `areas` are the least and how many more may be drawn. */
const DUG = Object.freeze({
  side: Object.freeze({ least: 22, spread: 3 }),
  areas: Object.freeze({ least: 6, spread: 2 }),
  /** The least a box is deep, cells. */
  deep: 6,
  /** A digger stops with this share of its box dug. */
  share: .72,
});

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/**
 * Digs `id` in its box: from the middle a cell at a time any way that stays inside, clearing the three by
 * three cells about it, the least a body can walk through. */
function dig(areas: Areas, { x0, z0, x1, z1 }: Box, id: number, pick: Pick): void {
  const enough = DUG.share * (x1 - x0 + 1) * (z1 - z0 + 1);
  let x = (x0 + x1) >> 1;
  let z = (z0 + z1) >> 1;
  let dug = 0;
  for (;;) {
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const cell = (z + dz) * areas.size + x + dx;
      if (areas.of[cell] === id) continue;
      areas.of[cell] = id;
      dug++;
    }
    if (dug >= enough) return;
    const [dx, dz] = STEPS[pick(STEPS.length)];
    x = Math.max(x0 + 1, Math.min(x1 - 1, x + dx));
    z = Math.max(z0 + 1, Math.min(z1 - 1, z + dz));
  }
}

/** **Burrows**: boxes side by side, each dug out by a digger that wanders, so that every wall is uneven. */
export function dug(pick: Pick): Areas {
  const side = DUG.side.least + pick(DUG.side.spread);
  const pits = boxes(side, DUG.areas.least + pick(DUG.areas.spread), DUG.deep, pick);
  const areas = noAreas(side, pits.length);
  pits.forEach((box, id) => dig(areas, box, id, pick));
  return areas;
}

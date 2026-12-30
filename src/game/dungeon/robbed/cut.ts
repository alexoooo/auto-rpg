import type { Pick } from "../draws.ts";
import { boxes, noAreas, type Areas } from "./areas.ts";

/** Set by eye. `side` and `areas` are the least and how many more may be drawn. */
const CUT = Object.freeze({
  side: Object.freeze({ least: 19, spread: 3 }),
  areas: Object.freeze({ least: 5, spread: 3 }),
  /** The least an area is deep, cells. */
  deep: 5,
});

/** **Halls**: one square building cut in two again and again by thin walls. */
export function cut(pick: Pick): Areas {
  const side = CUT.side.least + pick(CUT.side.spread);
  const halls = boxes(side, CUT.areas.least + pick(CUT.areas.spread), CUT.deep, pick);
  const areas = noAreas(side, halls.length);
  halls.forEach(({ x0, z0, x1, z1 }, id) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) areas.of[z * areas.size + x] = id;
  });
  return areas;
}

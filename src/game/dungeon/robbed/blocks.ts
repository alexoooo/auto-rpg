import { shuffle, type Pick } from "../draws.ts";
import { MARGIN, noAreas, type Areas } from "./areas.ts";

/** Blocks a side of the grid, and cells a side of a block. */
const GRID = 3;
const BLOCK = 7;

/** Written by hand: `.` floor, `#` rock. The middle three cells of each side are floor, three deep, so any side can be joined. */
const BLOCKS: readonly (readonly string[])[] = [
  [".......", ".......", ".......", ".......", ".......", ".......", "......."],
  ["##...##", "#.....#", ".......", ".......", ".......", "#.....#", "##...##"],
  ["##...##", "##...##", ".......", ".......", ".......", "##...##", "##...##"],
  ["##.....", "##.....", ".......", ".......", ".......", ".......", "......."],
  ["##.....", "##.....", ".......", ".......", ".......", ".....##", ".....##"],
  ["##...##", "##...##", ".......", ".......", ".......", ".......", "......."],
  [".......", ".......", ".......", "...#...", ".......", ".......", "......."],
  ["#.....#", ".......", ".......", "...#...", ".......", ".......", "#.....#"],
];

/** The grid's four corners, of which two stay rock. */
const CORNERS = [0, GRID - 1, GRID * (GRID - 1), GRID * GRID - 1];

/** **Blocks**: rooms written by hand, each once at the most, turned and mirrored, on a grid with two corners missing. */
export function blocks(pick: Pick): Areas {
  const corners = [...CORNERS];
  shuffle(corners, pick);
  const places = Array.from({ length: GRID * GRID }, (_, place) => place).filter(place => !corners.slice(0, 2).includes(place));
  const drawn = [...BLOCKS];
  shuffle(drawn, pick);
  const areas = noAreas(GRID * (BLOCK + 1) - 1, places.length);
  places.forEach((place, id) => {
    const turns = pick(4);
    const mirrored = pick(2) === 1;
    const cornerX = MARGIN + (place % GRID) * (BLOCK + 1);
    const cornerZ = MARGIN + Math.floor(place / GRID) * (BLOCK + 1);
    for (let row = 0; row < BLOCK; row++) for (let column = 0; column < BLOCK; column++) {
      if (drawn[id][row][column] !== ".") continue;
      let x = mirrored ? BLOCK - 1 - column : column;
      let z = row;
      for (let turn = 0; turn < turns; turn++) [x, z] = [BLOCK - 1 - z, x];
      areas.of[(cornerZ + z) * areas.size + cornerX + x] = id;
    }
  });
  return areas;
}

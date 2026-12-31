import { cos, sin } from "../../../core/math/real.ts";
import { CRYPT_FURNITURE } from "../../environment/furniture.ts";
import type { CryptPlacement } from "../crypt-plan.ts";
import { shuffle, type Pick } from "../draws.ts";
import type { Point, Post, Room, Yield } from "../map.ts";
import type { Item } from "../../../core/bodies/items/carried.ts";

/** How high the hilt of a sword hangs on a rack, m, set by eye. */
const HUNG = 1.4;

const within = ({ min, max }: Room, { x, z }: Point): boolean => x >= min.x - .5 && x <= max.x + .5 && z >= min.z - .5 && z <= max.z + .5;

/** The groups that hold `room`: those posted in it but the dead, whom nobody knows of, and one who only passes on his rounds. */
const holdersOf = (room: Room, waiting: readonly { readonly at: Point; readonly post: Post }[]): string[] =>
  [...new Set(waiting.filter(({ at, post: { does } }) => within(room, at) && (does.kind === "lie" ? does.known : does.kind === "stand"))
    .map(({ post }) => post.group))];

/** Whether what hangs on a piece turned so is seen: the game looks at a level from its corner of least x and z. Else its rack hides it. */
const shows = (turn: number): boolean => sin(turn) + cos(turn) < .5;

/** The furniture an item is put on, and how it is put there. */
const SETS = Object.freeze({ rack: "hung", tomb: "flat", altar: "flat" } as const);
const isSet = (piece: string): piece is keyof typeof SETS => Object.hasOwn(SETS, piece);

/**
 * **What there is to win in a building**, each where it is seen and on a piece of its own: a sword, hung on the camp's rack where it has
 * one that shows it, and a buckler laid on a tomb or an altar. Either goes elsewhere where that is taken or missing, to a place that
 * somebody holds before one that nobody does, and is left out where there is none.
 */
export function yieldsIn(
  rooms: readonly Room[], camp: number, placements: readonly CryptPlacement[],
  waiting: readonly { readonly at: Point; readonly post: Post }[], pick: Pick,
): Yield[] {
  const places = placements.flatMap(({ piece, x, z, turn, obstacleId }) => {
    const room = rooms.find(one => within(one, { x, z }));
    // A piece with no obstacle is litter, or heaped in an arch.
    if (!isSet(piece) || obstacleId === undefined || !room) return [];
    return [{ piece, at: { x, z }, turn, room: room.id, held: holdersOf(room, waiting) }];
  });
  shuffle(places, pick);
  const yields: Yield[] = [];
  const put = (item: Item, worth: (place: typeof places[number]) => number) => {
    if (!places.length) return;
    const best = places.reduce((a, b) => worth(b) > worth(a) ? b : a);
    places.splice(places.indexOf(best), 1);
    const { piece, at, turn, held } = best;
    const [, depth, height] = CRYPT_FURNITURE[piece];
    const hung = SETS[piece] === "hung";
    // A hung one is before its rack, not in it.
    const out = hung ? depth / 2 + .02 : 0;
    const before = { x: at.x + sin(turn) * out, z: at.z + cos(turn) * out };
    yields.push({ item, at: before, height: hung ? HUNG : height, turn, set: SETS[piece], held });
  };
  const hidden = ({ piece, turn }: typeof places[number]) => piece === "rack" && !shows(turn) ? 8 : 0;
  put("sword", place => (place.piece === "rack" ? place.room === camp ? 4 : 1 : 0) + (place.held.length ? 2 : 0) - hidden(place));
  put("buckler", place => (place.piece === "rack" ? 0 : 1) + (place.held.length ? 2 : 0) - hidden(place));
  return yields;
}

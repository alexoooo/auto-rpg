/** Flat pieces that close a surface where it is cut. */
export interface Caps {
  readonly positions: readonly number[];
  /** The vertex of the surface each vertex of the caps moves with. */
  readonly carriers: readonly number[];
  readonly indices: readonly number[];
}

/** A number for each vertex's place in `positions`: a surface has a vertex more than once where its picture or its normals part. */
function placesIn(positions: ArrayLike<number>): (vertex: number) => number {
  const places = new Map<string, number>();
  const known = new Map<number, number>();
  return (v) => {
    let place = known.get(v);
    if (place !== undefined) return place;
    const key = `${positions[3 * v]} ${positions[3 * v + 1]} ${positions[3 * v + 2]}`;
    place = places.get(key);
    if (place === undefined) places.set(key, place = places.size);
    known.set(v, place);
    return place;
  };
}

/** A surface cut in pieces. */
interface CutSurface {
  readonly positions: ArrayLike<number>;
  readonly indices: ArrayLike<number>;
  /** The piece each triangle is in. */
  readonly owners: ArrayLike<number>;
  /** Whether each vertex moved with another piece too before the cut. */
  readonly torn: ArrayLike<number>;
  /** The triangles more than one piece carried. Every rim is of these, as a triangle one piece carries has its neighbours in that piece. */
  readonly shared: readonly number[];
}

/**
 * **What closes a surface cut in pieces.** A piece's rim is the edges whose triangle on the other side is in another piece, and
 * those with none there whose ends were torn: a neck's skin ends inside the collar, and is open once the head is off. Each ring
 * of a rim is closed by a triangle from each of its edges to its middle.
 * A rim that is no ring is the cut edge of an open sheet, such as a cape's, and has nothing inside to fill.
 */
export function capsOf({ positions, indices, owners, torn, shared }: CutSurface): Caps {
  const place = placesIn(positions);
  const key = (from: number, to: number): number => place(from) * positions.length + place(to);
  const across = new Map<number, number>();
  const edges = (visit: (from: number, to: number, piece: number) => void): void => {
    for (const t of shared) for (let k = 0; k < 3; k++) visit(indices[3 * t + k]!, indices[3 * t + (k + 1) % 3]!, owners[t]!);
  };
  edges((from, to, piece) => across.set(key(from, to), piece));
  // Each piece's rim, by the place each edge starts from.
  const rims = new Map<number, Map<number, { readonly from: number; readonly to: number }[]>>();
  edges((from, to, piece) => {
    const other = across.get(key(to, from));
    if (other === undefined ? !(torn[from] && torn[to]) : other === piece) return;
    let rim = rims.get(piece);
    if (!rim) rims.set(piece, rim = new Map());
    const start = place(from);
    rim.set(start, [...rim.get(start) ?? [], { from, to }]);
  });
  const caps = { positions: [] as number[], carriers: [] as number[], indices: [] as number[] };
  const add = (carrier: number, at: readonly number[]): number => {
    caps.positions.push(...at);
    return caps.carriers.push(carrier) - 1;
  };
  const placeOf = (v: number): number[] => [positions[3 * v]!, positions[3 * v + 1]!, positions[3 * v + 2]!];
  for (const rim of rims.values()) {
    for (const start of rim.keys()) {
      const ring: number[] = [];
      let at = start;
      for (let edge = rim.get(at)!.pop(); edge; edge = rim.get(at)?.pop()) {
        ring.push(edge.from);
        at = place(edge.to);
        if (at === start) break;
      }
      if (at !== start || ring.length < 3) continue;
      const middle = [0, 1, 2].map((axis) => ring.reduce((sum, v) => sum + positions[3 * v + axis]!, 0) / ring.length);
      const centre = add(ring[0]!, middle);
      const corners = ring.map((v) => add(v, placeOf(v)));
      corners.forEach((corner, i) => caps.indices.push(corners[(i + 1) % corners.length]!, corner, centre));
    }
  }
  return caps;
}

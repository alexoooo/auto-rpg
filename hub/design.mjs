/**
 * **Many settings read from one playing of a skill's moments** (`research/minds/fork-bank.mjs
 * --points`): each moment is played under one point, every setting searched set at its low or
 * its high, and what each setting's high is worth over its low is read from all of them at once
 * (`effectsOf`). A moment's value is nearly its own draw whatever is changed (a change read
 * beside its baseline, moment by moment, spreads 0.11 to 0.14 where a moment's value spreads
 * 0.09 to 0.12), so a setting's two values, each played at half the moments, are told apart at
 * twice the error one change probed alone is read at (the head punch's 26 settings each at
 * ± 0.0035 where a change probed alone read at ± 0.0018), and as many settings as are searched
 * are read in the playing one took. A design played again draws which moment gets which point
 * anew (`designOf`'s `draw`), and its playings are read as one (`effectsOf`): four of them read
 * every setting at the error of one probed alone.
 */

/** A place in a skill's Option's config: its part, then its keys, dotted ("skill.tuning.<setting>", "aim.<setting>"). */
export const PLACE = /^[a-z]+([.][A-Za-z]+)+$/;

/** `value` set at `path` (its keys, dotted) in `into`, the objects on the way made. */
function setAt(into, path, value) {
  const keys = path.split(".");
  keys.slice(0, -1).reduce((at, key) => at[key] ??= {}, into)[keys.at(-1)] = value;
  return into;
}

/** What `settings` set on an Option's config (each `[place, value]`, `PLACE`), part by part: a design's point, a probe's settings (`set`). */
export const pointOf = (settings) => settings.reduce((point, [path, value]) => setAt(point, path, value), {});

/**
 * **A design over `dims`** (`[path, low, high]`: a place in the Option's config, dotted, and
 * the two values tried there): points each setting every one of them at its low or its high.
 * Which, at each point, is a row of the smallest Hadamard matrix (Sylvester's) with a column a
 * setting, and each point has its opposite: no two settings go the same way more often than
 * not, so each is read as if alone, and clear of any two acting together. Each point as what it
 * sets (`points`, a `--points` file's list) and where it stands by setting (`sides`: half
 * a step below or above the middle of the two), which `effectsOf` reads. The points in the
 * order made, or in one drawn by `draw` (a seed, not 0): a moment is given a point by its
 * place in the list, so another order is another point for each moment.
 */
export function designOf(dims, draw = 0) {
  let order = 2;
  while (order <= dims.length) order *= 2;
  const ones = (x) => { let n = 0; for (; x; x &= x - 1) n++; return n; }, rows = Array.from({ length: order }, (_, i) => dims.map((_, j) => ones(i & j + 1) % 2 ? -0.5 : 0.5));
  const made = rows.flatMap((one) => [one, one.map((s) => -s)]), sides = draw ? shuffled(made, draw) : made;
  return { points: sides.map((one) => pointOf(dims.map(([path, low, high], j) => [path, one[j] < 0 ? low : high]))), sides };
}

/** `list` in an order drawn by `seed` (mulberry32, Fisher and Yates). */
function shuffled(list, seed) {
  let a = seed >>> 0;
  const next = () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/**
 * **What each setting's high is worth over its low**, by least squares over the moments played
 * in every one of a design's `playings` (each its `sides`, `designOf`'s in the order it was
 * played in; `assigned`, each moment's point; `values`, each moment's value, by name):
 * each moment's value as a sum over the settings of its point's side times that setting's worth, and as
 * much of its baseline's value there (`was`) as the two share, which is little: taking the
 * baseline's whole from each would add its spread to every reading. Each worth with its error,
 * from what the fit leaves; `mean` what the design's moments are worth over the baseline's,
 * moment by moment (the settings' middles, as far as each acts evenly); `n` the moments read,
 * one counted in each playing it was played in, and `playings` how many those were. A moment
 * played twice is its own draw twice, under two points: what its two values share goes the same
 * way for a setting as often as not, so the playings are read as one.
 * Null where they are too few to fit.
 */
export function effectsOf(playings, was) {
  const played = playings.flatMap(({ sides, assigned, values }) => Object.keys(values).filter((name) => assigned[name] !== undefined && was[name] !== undefined)
    .map((name) => ({ side: sides[assigned[name]], value: values[name], was: was[name] })));
  const n = played.length, d = playings[0].sides[0].length + 2;
  if (n <= d) return null;
  const before = played.reduce((sum, one) => sum + one.was, 0) / n, rowOf = (one) => [1, one.was - before, ...one.side];
  const xtx = Array.from({ length: d }, () => new Float64Array(d)), xty = new Float64Array(d);
  for (const one of played) { const x = rowOf(one), y = one.value; for (let i = 0; i < d; i++) { xty[i] += x[i] * y; for (let j = 0; j < d; j++) xtx[i][j] += x[i] * x[j]; } }
  const inverse = inverseOf(xtx);
  if (!inverse) return null;
  const beta = inverse.map((row) => row.reduce((sum, value, j) => sum + value * xty[j], 0));
  const left = played.reduce((sum, one) => sum + (one.value - rowOf(one).reduce((s, x, i) => s + x * beta[i], 0)) ** 2, 0) / (n - d);
  const moved = played.map((one) => one.value - one.was), mean = moved.reduce((sum, x) => sum + x, 0) / n, round = (x) => Number(x.toFixed(4));
  return { n, playings: playings.length, mean: { value: round(mean), se: round(Math.sqrt(moved.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (n - 1) / n)) },
    worth: playings[0].sides[0].map((_, j) => ({ value: round(beta[j + 2]), se: round(Math.sqrt(left * inverse[j + 2][j + 2])) })) };
}

/** The inverse of the square matrix `m` by elimination, or null where it has none. */
function inverseOf(m) {
  const n = m.length, a = m.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => +(i === j))]);
  for (let c = 0; c < n; c++) {
    const pivot = a.slice(c).reduce((best, row, k) => Math.abs(row[c]) > Math.abs(a[best][c]) ? c + k : best, c);
    if (Math.abs(a[pivot][c]) < 1e-12) return null;
    [a[c], a[pivot]] = [a[pivot], a[c]];
    const by = a[c][c];
    a[c] = a[c].map((value) => value / by);
    for (let r = 0; r < n; r++) if (r !== c) { const f = a[r][c]; if (f) a[r] = a[r].map((value, j) => value - f * a[c][j]); }
  }
  return a.map((row) => row.slice(n));
}

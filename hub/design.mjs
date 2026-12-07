/**
 * **Many settings read from one playing of a skill's moments** (`research/minds/fork-bank.mjs
 * --points`): each moment is played under one point, every setting searched set at its low or
 * its high, and what each setting's high is worth over its low is read from all of them at once
 * (`effectsOf`). A moment's value is nearly its own draw whatever is changed (a change read
 * beside its baseline, moment by moment, spreads 0.11 to 0.14 where a moment's value spreads
 * 0.09 to 0.12), so a setting's two values, each played at half the moments, are told apart at half again the
 * error one change probed alone is read at, and as many settings as are searched are read in
 * the playing one took.
 */

/** `value` set at `path` (its keys, dotted) in `into`, the objects on the way made. */
function setAt(into, path, value) {
  const keys = path.split(".");
  keys.slice(0, -1).reduce((at, key) => at[key] ??= {}, into)[keys.at(-1)] = value;
  return into;
}

/**
 * **A design over `dims`** (`[path, low, high]`: a place in the Option's config, dotted, and
 * the two values tried there): points each setting every one of them at its low or its high.
 * Which, at each point, is a row of the smallest Hadamard matrix (Sylvester's) with a column a
 * setting, and each point has its opposite: no two settings go the same way more often than
 * not, so each is read as if alone, and clear of any two acting together. Each point as what it
 * sets (`points`, a `--points` file's list) and where it stands by setting (`sides`: half
 * a step below or above the middle of the two), which `effectsOf` reads.
 */
export function designOf(dims) {
  let order = 2;
  while (order <= dims.length) order *= 2;
  const ones = (x) => { let n = 0; for (; x; x &= x - 1) n++; return n; }, rows = Array.from({ length: order }, (_, i) => dims.map((_, j) => ones(i & j + 1) % 2 ? -0.5 : 0.5));
  const sides = rows.flatMap((one) => [one, one.map((s) => -s)]);
  return { points: sides.map((one) => dims.reduce((point, [path, low, high], j) => setAt(point, path, one[j] < 0 ? low : high), {})), sides };
}

/**
 * **What each setting's high is worth over its low**, by least squares over the moments played:
 * each moment's value (`values`, by name) as a sum over the settings of its point's side
 * (`sides`, `designOf`'s; `assigned`: each moment's point) times that setting's worth, and as
 * much of its baseline's value there (`was`) as the two share, which is little: taking the
 * baseline's whole from each would add its spread to every reading. Each worth with its error,
 * from what the fit leaves; `mean` what the design's moments are worth over the baseline's,
 * moment by moment (the settings' middles, as far as each acts evenly); `n` the moments read.
 * Null where they are too few to fit.
 */
export function effectsOf(sides, assigned, values, was) {
  const names = Object.keys(values).filter((name) => assigned[name] !== undefined && was[name] !== undefined), n = names.length, d = sides[0].length + 2;
  if (n <= d) return null;
  const before = names.reduce((sum, name) => sum + was[name], 0) / n, rowOf = (name) => [1, was[name] - before, ...sides[assigned[name]]];
  const xtx = Array.from({ length: d }, () => new Float64Array(d)), xty = new Float64Array(d);
  for (const name of names) { const x = rowOf(name), y = values[name]; for (let i = 0; i < d; i++) { xty[i] += x[i] * y; for (let j = 0; j < d; j++) xtx[i][j] += x[i] * x[j]; } }
  const inverse = inverseOf(xtx);
  if (!inverse) return null;
  const beta = inverse.map((row) => row.reduce((sum, value, j) => sum + value * xty[j], 0));
  const left = names.reduce((sum, name) => sum + (values[name] - rowOf(name).reduce((s, x, i) => s + x * beta[i], 0)) ** 2, 0) / (n - d);
  const moved = names.map((name) => values[name] - was[name]), mean = moved.reduce((sum, x) => sum + x, 0) / n, round = (x) => Number(x.toFixed(4));
  return { n, mean: { value: round(mean), se: round(Math.sqrt(moved.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (n - 1) / n)) },
    worth: sides[0].map((_, j) => ({ value: round(beta[j + 2]), se: round(Math.sqrt(left * inverse[j + 2][j + 2])) })) };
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

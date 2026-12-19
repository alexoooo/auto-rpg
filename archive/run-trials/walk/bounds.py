import io
# On the contact form: a carrying freedom's strength as two limits on the wrench (its torque affine in it once the accelerations
# are eliminated), each with a slack at a heavy cost; carrying freedoms no longer pinned.
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("const PIN_ROWS: number[] = [];\n", """const PIN_ROWS: number[] = [];
const CARRY: number[] = [];
let CARRY_F = new Float64Array(0);
const BOUNDED = groundWrenchWork(8, 0);
const SLACK_COST = 1e4;
""")
# carrying freedoms and their wrench coefficients, once a frame
ed("  if (AF.length < b.capacity * 12) AF = new Float64Array(b.capacity * 12);\n", """  if (AF.length < b.capacity * 12) AF = new Float64Array(b.capacity * 12);
  CARRY.length = 0;
  for (let i = 0; i < n; i++) if (bearing.some((limb) => limb.memory.channels.includes(i) || limb.stem.includes(i))) CARRY.push(i);
  if (CARRY_F.length < CARRY.length * Math.max(nf, 1)) CARRY_F = new Float64Array(CARRY.length * Math.max(nf, 1));
  CARRY_F.fill(0, 0, CARRY.length * Math.max(nf, 1));
  for (let q = 0; q < CARRY.length; q++) {
    const i = CARRY[q]!;
    const m = dynamics.axis(i);
    const v = dynamics.pivot(i);
    for (let k = 0; k < bearing.length; k++) {
      const limb = bearing[k]!;
      if (!limb.memory.channels.includes(i) && !limb.stem.includes(i)) continue;
      const o = b.wrench.first[k]!;
      const at = patchPlace(limb.work.patch!);
      const d0 = at.x - v[0];
      const d1 = at.y - v[1];
      const d2 = at.z - v[2];
      CARRY_F[q * nf + o] = m[1] * d2 - m[2] * d1;
      CARRY_F[q * nf + o + 1] = m[2] * d0 - m[0] * d2;
      CARRY_F[q * nf + o + 2] = m[0] * d1 - m[1] * d0;
      if (limb.work.patch!.kind === "sole") for (let a = 0; a < 3; a++) CARRY_F[q * nf + o + 3 + a] = m[a]!;
    }
  }
""")
ed("    solveContact(b, rows, nf, limits);\n    while (holdStops(b, muscles)) solveContact(b, rows, nf, limits);\n",
   "    solveContact(b, rows, nf, limits, muscles);\n    while (holdStops(b, muscles)) solveContact(b, rows, nf, limits, muscles);\n")
ed("      if ((work.fixed[i] && !b.inLimb[i]) || !Number.isNaN(pinned[i]!) || b.stopped[i]) continue;",
   "      if ((work.fixed[i] && !b.inLimb[i]) || !Number.isNaN(pinned[i]!) || b.stopped[i] || CARRY.includes(i)) continue;")
ed("function solveContact(b: WholeBodyWork, rows: number, nf: number, limits: number): void {",
   "function solveContact(b: WholeBodyWork, rows: number, nf: number, limits: number, muscles: MuscleReading): void {")
ed("""    for (const factor of cw.factors) factor.valid = false;
    cw.x.fill(0, 0, nf);
    for (let k = 0; k < b.bearing.length; k++) cw.x[cw.first[k]! + 1] = CONTACT_START;
    activeSet(cw, nf, limits);
  }""", """    boundedShare(b, nf, limits, m, muscles);
  }""")
ed("""/** Prepare the bearing contacts shared by every pass of this motor update. */""", """/**
 * The patches' wrenches within their cones and every carrying freedom's torque within its strength, each torque bound with a
 * slack at `SLACK_COST`: the reduced problem in `b.wrench`'s H and g, the accelerations x = k - K f in `FK`.
 */
function boundedShare(b: WholeBodyWork, nf: number, limits: number, m: number, muscles: MuscleReading): void {
  const dynamics = muscles.dynamics;
  const R = dynamics.root;
  const N = b.size;
  const { known, unknown } = b;
  const cw = b.wrench;
  const ns = CARRY.length;
  const n2 = nf + ns;
  const total = limits + 3 * ns;
  const w2 = BOUNDED;
  if (n2 > w2.unknowns || total > w2.limits) throw new Error(`a bounded share of ${n2} unknowns and ${total} limits`);
  w2.H.fill(0, 0, n2 * n2);
  w2.g.fill(0, 0, n2);
  let scale = 0;
  for (let i = 0; i < nf; i++) {
    for (let j = 0; j < nf; j++) w2.H[i * n2 + j] = cw.H[i * nf + j]!;
    w2.g[i] = cw.g[i]!;
    scale = Math.max(scale, Math.abs(cw.H[i * nf + i]!));
  }
  for (let q = 0; q < ns; q++) w2.H[(nf + q) * n2 + nf + q] = SLACK_COST * (1 + scale);
  w2.C.fill(0, 0, total * n2);
  w2.d.fill(0, 0, total);
  for (let l = 0; l < limits; l++) {
    for (let j = 0; j < nf; j++) w2.C[l * n2 + j] = cw.C[l * nf + j]!;
    w2.d[l] = cw.d[l]!;
  }
  // The start: a light press at each patch, the slacks as wide as that start needs.
  w2.x.fill(0, 0, n2);
  for (let k = 0; k < b.bearing.length; k++) w2.x[cw.first[k]! + 1] = CONTACT_START;
  const T = FT;
  for (let q = 0; q < ns; q++) {
    const i = CARRY[q]!;
    // tau_i = a . x + bias - gravity - contact(f), x = k - K f over the unknowns, the known as they are.
    let t0 = dynamics.bias[i]! - dynamics.gravity[i]!;
    for (let c = 0; c < N; c++) {
      if (!Number.isNaN(known[c]!)) t0 += (c < 6 ? R.coupling[c]![i]! : dynamics.mass[i]![c - 6]!) * known[c]!;
    }
    for (let j = 0; j < nf; j++) T[j] = -CARRY_F[q * nf + j]!;
    for (let u = 0; u < m; u++) {
      const c = unknown[u]!;
      const a = c < 6 ? R.coupling[c]![i]! : dynamics.mass[i]![c - 6]!;
      if (a === 0) continue;
      t0 += a * FK[u * (nf + 1) + nf]!;
      for (let j = 0; j < nf; j++) T[j] = T[j]! - a * FK[u * (nf + 1) + j]!;
    }
    const up = muscles.strength(i, 1);
    const down = muscles.strength(i, -1);
    const r = limits + 3 * q;
    for (let j = 0; j < nf; j++) {
      w2.C[r * n2 + j] = -T[j]!;
      w2.C[(r + 1) * n2 + j] = T[j]!;
    }
    w2.C[r * n2 + nf + q] = up;
    w2.d[r] = up - t0;
    w2.C[(r + 1) * n2 + nf + q] = down;
    w2.d[r + 1] = t0 + down;
    w2.C[(r + 2) * n2 + nf + q] = 1;
    let start = t0;
    for (let j = 0; j < nf; j++) start += T[j]! * w2.x[j]!;
    w2.x[nf + q] = Math.max(0, (start - up) / (up || 1), (-down - start) / (down || 1)) + 1e-3;
  }
  for (const factor of w2.factors) factor.valid = false;
  activeSet(w2, n2, total);
  for (let j = 0; j < nf; j++) cw.x[j] = w2.x[j]!;
}

/** Prepare the bearing contacts shared by every pass of this motor update. */""")
io.open(p,'w',encoding='utf8',newline='').write(s)

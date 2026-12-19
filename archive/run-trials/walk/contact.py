import io
# Probe: the body's accelerations and the bearing patches' wrenches in one problem (the root's Newton-Euler and the held patches
# heavy rows, every freedom past its strength pinned, the ground's wrench in the pinned rows), the wrenches within their cones.
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/contact-wrench.ts', [
 ("function activeSet(work: GroundWrenchWork, n: number, limits: number): void {", "export function activeSet(work: GroundWrenchWork, n: number, limits: number): void {"),
 ("function unknownsOf(kind: Patch[\"kind\"]): number {", "export function unknownsOf(kind: Patch[\"kind\"]): number {"),
 ("function limitsOf(kind: Patch[\"kind\"]): number {", "export function limitsOf(kind: Patch[\"kind\"]): number {"),
])
edit('src/control/solve.ts', [
 ("  groundWrenchWork, patchPlace, prepareGroundWrench, type GroundWrenchShare,", "  activeSet, groundWrenchWork, limitsOf, patchPlace, prepareGroundWrench, unknownsOf, type GroundWrenchShare,"),
 ("  // Nothing bearing, the ground gives no wrench and the root goes as gravity\n", "  old: {\n  if (CONTACT && !assist?.on) {\n    contactPasses(b, muscles, work, ask, bearing, R, base);\n    break old;\n  }\n  // Nothing bearing, the ground gives no wrench and the root goes as gravity\n"),
 ("    ask.shortfall.force.addInPlaceFromFloats(-fx, -fy, -fz);\n  }\n  // The commands", "    ask.shortfall.force.addInPlaceFromFloats(-fx, -fy, -fz);\n  }\n  }\n  // The commands"),
 ("""/** Prepare the bearing contacts shared by every pass of this motor update. */""", r'''const CONTACT = true;
const NEWTON = 1e6;
const CONTACT_START = 1e-3;
let AF = new Float64Array(0);
let FH = new Float64Array(0);
let FG = new Float64Array(0);
let FK = new Float64Array(0);
let FT = new Float64Array(0);
const PIN_ROWS: number[] = [];

/** The passes of the contact form: the rows, the root's Newton-Euler with the patches' wrench, the pins with theirs. */
function contactPasses(
  b: WholeBodyWork, muscles: MuscleReading, work: ServoWork, ask: WholeBodyAsk, bearing: readonly Limb[],
  R: MuscleReading["dynamics"]["root"], base: number,
): void {
  const n = b.count;
  const dynamics = muscles.dynamics;
  const { pinned, known, A } = b;
  const cw = b.wrench;
  let nf = 0;
  let limits = 0;
  if (bearing.length) {
    prepareShares(b, bearing, R, ask.lever, ask.yaw);
    for (const limb of bearing) {
      nf += unknownsOf(limb.work.patch!.kind);
      limits += limitsOf(limb.work.patch!.kind);
    }
  }
  const g = R.gravity;
  const weight = Math.sqrt(g[3]! * g[3]! + g[4]! * g[4]! + g[5]! * g[5]!);
  if (AF.length < b.capacity * 12) AF = new Float64Array(b.capacity * 12);
  for (let pass = 0; pass < PASSES; pass++) {
    let rows = base;
    if (ask.pitch.on) rows = pitchRow(b, rows, R, ask);
    const newton = rows;
    for (let r = 0; r < 6; r++) {
      const scale = 1 / (r < 3 ? weight * ask.lever : weight);
      const at = openRow(b, rows++, (R.gravity[r]! - R.bias[r]!) * scale, NEWTON);
      for (let c = 0; c < 6; c++) A[at + c] = R.mass[r]![c]! * scale;
      const coupling = R.coupling[r]!;
      for (let i = 0; i < n; i++) A[at + 6 + i] = coupling[i]! * scale;
    }
    PIN_ROWS.length = 0;
    for (let i = 0; i < n; i++) if (!Number.isNaN(pinned[i]!)) {
      known[6 + i] = NaN;
      PIN_ROWS.push(rows, i);
      rows = torqueRow(b, rows, muscles, i, pinned[i]!, 0);
    }
    AF.fill(0, 0, rows * Math.max(nf, 1));
    for (let r = 0; r < 6; r++) {
      const scale = 1 / (r < 3 ? weight * ask.lever : weight);
      const from = r < 3 ? 3 + r : r - 3;
      for (let j = 0; j < nf; j++) AF[(newton + r) * nf + j] = -cw.A[from * nf + j]! * scale;
    }
    for (let p = 0; p < PIN_ROWS.length; p += 2) {
      const row = PIN_ROWS[p]!;
      const i = PIN_ROWS[p + 1]!;
      const scale = 1 / (Math.max(muscles.strength(i, 1), muscles.strength(i, -1)) || 1);
      const m = dynamics.axis(i);
      const q = dynamics.pivot(i);
      for (let k = 0; k < bearing.length; k++) {
        const limb = bearing[k]!;
        if (!limb.memory.channels.includes(i) && !limb.stem.includes(i)) continue;
        const o = cw.first[k]!;
        const at = patchPlace(limb.work.patch!);
        const d0 = at.x - q[0];
        const d1 = at.y - q[1];
        const d2 = at.z - q[2];
        AF[row * nf + o] = -(m[1] * d2 - m[2] * d1) * scale;
        AF[row * nf + o + 1] = -(m[2] * d0 - m[0] * d2) * scale;
        AF[row * nf + o + 2] = -(m[0] * d1 - m[1] * d0) * scale;
        if (limb.work.patch!.kind === "sole") for (let a = 0; a < 3; a++) AF[row * nf + o + 3 + a] = -m[a]! * scale;
      }
    }
    solveContact(b, rows, nf, limits);
    while (holdStops(b, muscles)) solveContact(b, rows, nf, limits);
    for (let k = 0; k < bearing.length; k++) {
      const o = cw.first[k]!;
      b.shares[k]!.force.set(cw.x[o]!, cw.x[o + 1]!, cw.x[o + 2]!);
      if (bearing[k]!.work.patch!.kind === "sole") b.shares[k]!.moment.set(cw.x[o + 3]!, cw.x[o + 4]!, cw.x[o + 5]!);
      else b.shares[k]!.moment.setAll(0);
    }
    torques(b, muscles, bearing);
    let clipped = false;
    for (let i = 0; i < n; i++) {
      if ((work.fixed[i] && !b.inLimb[i]) || !Number.isNaN(pinned[i]!) || b.stopped[i]) continue;
      const t = b.torque[i]!;
      const sense = t >= 0 ? 1 : -1;
      const strength = muscles.strength(i, sense);
      if (Math.abs(t) > strength) {
        pinned[i] = sense * strength;
        clipped = true;
      }
    }
    if (!clipped) break;
  }
  // What the aims miss: the centre's in force, the spin's in the root's inertia.
  const { x, y } = b;
  const N = b.size;
  const mass = R.mass[3]![3]!;
  const miss = [0, 0, 0, 0, 0, 0];
  for (let r = 0; r < 6; r++) {
    let v = 0;
    for (let c = 0; c < N; c++) v += A[r * N + c]! * x[c]!;
    miss[r] = y[r]! - v;
  }
  const spin = [0, 0, 0];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) spin[r] += R.mass[r]![c]! * miss[c]!;
  ask.shortfall.force.set(mass * miss[3]!, mass * miss[4]!, mass * miss[5]!);
  ask.shortfall.moment.set(spin[0]!, spin[1]!, spin[2]!);
  ask.helped.force.setAll(0);
  ask.helped.moment.setAll(0);
  groundWrenchTo(b, R);
}

/**
 * The least of the rows' weighted misses over the unknown accelerations and the patches' wrenches (`AF`, `nf` of them), the
 * wrenches within their `limits`: the accelerations eliminated, the wrenches by the share's active set.
 */
function solveContact(b: WholeBodyWork, rows: number, nf: number, limits: number): void {
  const N = b.size;
  const { A, y, w, L, x, known, unknown } = b;
  const cw = b.wrench;
  let m = 0;
  for (let c = 0; c < N; c++) if (Number.isNaN(known[c]!)) unknown[m++] = c;
  const Z = m + nf;
  if (FH.length < Z * Z) FH = new Float64Array(Z * Z);
  if (FG.length < Z) FG = new Float64Array(Z);
  if (FK.length < m * (nf + 1)) FK = new Float64Array(m * (nf + 1));
  if (FT.length < Z) FT = new Float64Array(Z);
  FH.fill(0, 0, Z * Z);
  FG.fill(0, 0, Z);
  const cols: number[] = [];
  const vals: number[] = [];
  for (let r = 0; r < rows; r++) {
    const at = r * N;
    let target = y[r]!;
    cols.length = 0;
    vals.length = 0;
    let column = 0;
    for (let c = 0; c < N; c++) {
      const ac = A[at + c]!;
      if (Number.isNaN(known[c]!)) {
        if (ac !== 0) {
          cols.push(column);
          vals.push(ac);
        }
        column++;
      } else if (ac !== 0) target -= ac * known[c]!;
    }
    for (let j = 0; j < nf; j++) {
      const v = AF[r * nf + j]!;
      if (v !== 0) {
        cols.push(m + j);
        vals.push(v);
      }
    }
    const weight = w[r]!;
    for (let a = 0; a < cols.length; a++) {
      const wi = weight * vals[a]!;
      FG[cols[a]!] = FG[cols[a]!]! + wi * target;
      for (let c = 0; c < cols.length; c++) FH[cols[a]! * Z + cols[c]!] = FH[cols[a]! * Z + cols[c]!]! + wi * vals[c]!;
    }
  }
  for (let i = 0; i < m; i++) FH[i * Z + i] = FH[i * Z + i]! + DAMPING;
  let scale = 0;
  for (let j = 0; j < nf; j++) scale = Math.max(scale, FH[(m + j) * Z + m + j]!);
  for (let j = 0; j < nf; j++) FH[(m + j) * Z + m + j] = FH[(m + j) * Z + m + j]! + 1e-6 * (scale || 1) * cw.D[j]!;
  for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) {
    let sum = FH[i * Z + j]!;
    for (let k = 0; k < j; k++) sum -= L[i * m + k]! * L[j * m + k]!;
    L[i * m + j] = i === j ? Math.sqrt(sum) : sum / L[j * m + j]!;
  }
  // K's columns: H_xx^-1 H_xf, then H_xx^-1 g_x last.
  for (let col = 0; col <= nf; col++) {
    for (let i = 0; i < m; i++) {
      let sum = col < nf ? FH[i * Z + m + col]! : FG[i]!;
      for (let k = 0; k < i; k++) sum -= L[i * m + k]! * FT[k]!;
      FT[i] = sum / L[i * m + i]!;
    }
    for (let i = m - 1; i >= 0; i--) {
      let sum = FT[i]!;
      for (let k = i + 1; k < m; k++) sum -= L[k * m + i]! * FK[k * (nf + 1) + col]!;
      FK[i * (nf + 1) + col] = sum / L[i * m + i]!;
    }
  }
  if (nf) {
    for (let i = 0; i < nf; i++) {
      for (let j = 0; j < nf; j++) {
        let sum = FH[(m + i) * Z + m + j]!;
        for (let u = 0; u < m; u++) sum -= FH[u * Z + m + i]! * FK[u * (nf + 1) + j]!;
        cw.H[i * nf + j] = sum;
      }
      let gi = FG[m + i]!;
      for (let u = 0; u < m; u++) gi -= FH[u * Z + m + i]! * FK[u * (nf + 1) + nf]!;
      cw.g[i] = -gi;
    }
    for (const factor of cw.factors) factor.valid = false;
    cw.x.fill(0, 0, nf);
    for (let k = 0; k < b.bearing.length; k++) cw.x[cw.first[k]! + 1] = CONTACT_START;
    activeSet(cw, nf, limits);
  }
  for (let c = 0; c < N; c++) x[c] = known[c]!;
  for (let i = 0; i < m; i++) {
    let v = FK[i * (nf + 1) + nf]!;
    for (let j = 0; j < nf; j++) v -= FK[i * (nf + 1) + j]! * cw.x[j]!;
    x[unknown[i]!] = v;
  }
}

/** Prepare the bearing contacts shared by every pass of this motor update. */'''),
])

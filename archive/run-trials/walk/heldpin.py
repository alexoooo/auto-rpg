import io
# Probe: one held sole's freedoms past their strength pinned at it, their torque rows with the ground's torque at them read from
# the solution's own wrench (W at the centre, all of it on the one patch); what the pins take off the asked wrench reported short.
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("let HELD_ON = false;\n", "let HELD_ON = false;\nconst HELD_CH = new Uint8Array(512);\nconst W_ASKED = new Float64Array(6);\n")
ed("""  const share = bearing.length ? prepareShares(b, bearing, R, ask.lever, ask.yaw) : null;
""", """  const share = bearing.length ? prepareShares(b, bearing, R, ask.lever, ask.yaw) : null;
  HELD_CH.fill(0);
  const held = HELD_ON && bearing.length === 1 && bearing[0]!.work.ahead.every((a) => Number.isNaN(a)) ? bearing[0]! : null;
  if (held) for (const i of held.memory.channels) HELD_CH[i] = 1;
  let heldPinned = false;
""")
ed("""      rows = torqueRow(b, rows, muscles, i, pinned[i]!, b.contact[i]!);
""", """      rows = HELD_CH[i] ? heldTorqueRow(b, rows, muscles, R, i, pinned[i]!) : torqueRow(b, rows, muscles, i, pinned[i]!, b.contact[i]!);
""")
ed("""      if (!asked && !shortfall(b, share, ask, assist) && !last) {""", """      if (!asked) W_ASKED.set(b.W.subarray(0, 6));
      if (!asked && !shortfall(b, share, ask, assist) && !last) {""")
ed("""      if ((work.fixed[i] && !inLimb[i]) || !Number.isNaN(pinned[i]!) || b.carries[i] || b.stopped[i]) continue;
      const t = b.torque[i]!;
      const sense = t >= 0 ? 1 : -1;
      const strength = muscles.strength(i, sense);
      if (Math.abs(t) > strength) {
        pinned[i] = sense * strength;
        clipped = true;
      }""", """      if ((work.fixed[i] && !inLimb[i]) || !Number.isNaN(pinned[i]!) || (b.carries[i] && !HELD_CH[i]) || b.stopped[i]) continue;
      const t = b.torque[i]!;
      const sense = t >= 0 ? 1 : -1;
      const strength = muscles.strength(i, sense);
      if (Math.abs(t) > strength) {
        pinned[i] = sense * strength;
        clipped = true;
        if (HELD_CH[i]) heldPinned = true;
      }""")
ed("""  for (const limb of bearing) {
    const patch = limb.work.patch!;
    const at = patchPlace(patch);""", """  if (heldPinned) {
    groundWrenchTo(b, R);
    ask.shortfall.force.addInPlaceFromFloats(W_ASKED[3]! - b.W[3]!, W_ASKED[4]! - b.W[4]!, W_ASKED[5]! - b.W[5]!);
  }
  for (const limb of bearing) {
    if (limb === held && heldPinned) continue;
    const patch = limb.work.patch!;
    const at = patchPlace(patch);""")
ed("""/**
 * The root's rows held to the wrench `given`""", """/**
 * Freedom `i` of the one held sole's limb at `torque`: its inverse dynamics less the ground's torque at it, the whole of the
 * ground's wrench (`groundWrenchTo`, at the root's centre) on its patch, both linear in the solution.
 */
function heldTorqueRow(
  b: WholeBodyWork, rows: number, muscles: MuscleReading, R: MuscleReading["dynamics"]["root"], i: number, torque: number,
): number {
  const dynamics = muscles.dynamics;
  const n = b.count;
  const { A } = b;
  const m = dynamics.axis(i);
  const p = dynamics.pivot(i);
  const c0 = R.centre[0]! - p[0];
  const c1 = R.centre[1]! - p[1];
  const c2 = R.centre[2]! - p[2];
  const k = [m[0], m[1], m[2], m[1] * c2 - m[2] * c1, m[2] * c0 - m[0] * c2, m[0] * c1 - m[1] * c0];
  const scale = 1 / (Math.max(muscles.strength(i, 1), muscles.strength(i, -1)) || 1);
  let target = torque - dynamics.bias[i]! + dynamics.gravity[i]!;
  for (let r = 0; r < 6; r++) target += k[r]! * (R.bias[r]! - R.gravity[r]!);
  const at = openRow(b, rows++, target * scale, WEIGHT.torque);
  for (let c = 0; c < 6; c++) {
    let v = R.coupling[c]![i]!;
    for (let r = 0; r < 6; r++) v -= k[r]! * R.mass[r]![c]!;
    A[at + c] = v * scale;
  }
  const row = dynamics.mass[i]!;
  for (let j = 0; j < n; j++) {
    let v = row[j]!;
    for (let r = 0; r < 6; r++) v -= k[r]! * R.coupling[r]![j]!;
    A[at + 6 + j] = v * scale;
  }
  return rows;
}

/**
 * The root's rows held to the wrench `given`""")
io.open(p,'w',encoding='utf8',newline='').write(s)

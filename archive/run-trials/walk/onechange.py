import io, sys
ankle = len(sys.argv) > 1
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
start = s.index("    torques(b, muscles, bearing);\n    let clipped = false;\n    for (let i = 0; i < n; i++) {\n      if ((work.fixed[i] && !b.inLimb[i])")
end = s.index("    if (!clipped) break;\n  }\n  // What the aims miss")
new = """    torques(b, muscles, bearing);
    // One change a pass, as an active set makes it: the pin the solution pulls furthest from let go, or else the freedom furthest
    // past its strength pinned there.
    let slack = -1;
    let most = 0;
    for (let i = 0; i < n; i++) {
      const held = pinned[i]!;
      if (Number.isNaN(held)) continue;
      const pull = (held > 0 ? held - b.torque[i]! : b.torque[i]! - held) / Math.abs(held || 1);
      if (pull > most) {
        most = pull;
        slack = i;
      }
    }
    if (slack >= 0) {
      pinned[slack] = NaN;
      known[6 + slack] = b.inLimb[slack] || work.fixed[slack] ? NaN : work.accel[slack]!;
      continue;
    }
    let worst = -1;
    let over = 1;
    for (let i = 0; i < n; i++) {
      if ((work.fixed[i] && !b.inLimb[i]) || !Number.isNaN(pinned[i]!) || b.stopped[i]) continue;
""" + ("      if (!ask.ankle && SOLE_ANKLE[i]) continue;\n" if ankle else "") + """      const t = b.torque[i]!;
      const strength = muscles.strength(i, t >= 0 ? 1 : -1);
      const ratio = strength > 0 ? Math.abs(t) / strength : Infinity;
      if (ratio > over) {
        over = ratio;
        worst = i;
      }
    }
    if (worst < 0) break;
    const sense = b.torque[worst]! >= 0 ? 1 : -1;
    pinned[worst] = sense * muscles.strength(worst, sense);
"""
s = s[:start] + new + s[end+len("    if (!clipped) break;\n"):]
a="  for (let pass = 0; pass < PASSES; pass++) {\n    let rows = base;\n    if (ask.pitch.on)"
assert s.count(a)==1
s=s.replace(a,"  for (let pass = 0; pass < 4 * PASSES; pass++) {\n    let rows = base;\n    if (ask.pitch.on)")
if ankle:
    a="  if (AF.length < b.capacity * 12) AF = new Float64Array(b.capacity * 12);\n"
    assert s.count(a)==1
    s=s.replace(a, a+"""  SOLE_ANKLE.fill(0);
  for (const limb of bearing) {
    const patch = limb.work.patch!;
    if (patch.kind !== "sole") continue;
    for (const i of limb.memory.channels) {
      const q = dynamics.pivot(i);
      if (hypot(q[0] - patch.ankle.x, q[1] - patch.ankle.y, q[2] - patch.ankle.z) < ANKLE_SAME) SOLE_ANKLE[i] = 1;
    }
  }
""")
    a="const PIN_ROWS: number[] = [];\n"
    s=s.replace(a, a+"const SOLE_ANKLE = new Uint8Array(512);\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

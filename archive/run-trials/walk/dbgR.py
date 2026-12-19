import io
# Probe: a bearing limb's shortfall as the least-squares force change whose torque is each clipped freedom's excess and nothing at its others.
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
j=s.index("  // The commands: every freedom but a pushed one.")
i=j
new='''  TRUER.fill(0);
  for (const limb of bearing) {
    const patch = limb.work.patch!;
    const at = patchPlace(patch);
    const ankle = patch.kind === "sole" && !ask.ankle ? patch.ankle : null;
    NORMAL.fill(0);
    RIGHT.fill(0);
    let clipped = false;
    for (const i of limb.memory.channels) {
      const t = b.torque[i]!;
      const strength = muscles.strength(i, t >= 0 ? 1 : -1);
      const m = muscles.dynamics.axis(i);
      const p = muscles.dynamics.pivot(i);
      if (ankle && hypot(p[0] - ankle.x, p[1] - ankle.y, p[2] - ankle.z) < ANKLE_SAME) continue;
      const d0 = at.x - p[0];
      const d1 = at.y - p[1];
      const d2 = at.z - p[2];
      const row = [m[1] * d2 - m[2] * d1, m[2] * d0 - m[0] * d2, m[0] * d1 - m[1] * d0];
      const excess = Math.abs(t) > strength ? t - Math.sign(t) * strength : 0;
      clipped ||= excess !== 0;
      for (let r = 0; r < 3; r++) {
        RIGHT[r] += row[r]! * excess;
        for (let c = 0; c < 3; c++) NORMAL[r * 3 + c] += row[r]! * row[c]!;
      }
    }
    if (!clipped) continue;
    const ridge = 1e-6 * (NORMAL[0]! + NORMAL[4]! + NORMAL[8]!) + 1e-12;
    NORMAL[0] += ridge;
    NORMAL[4] += ridge;
    NORMAL[8] += ridge;
    solve3To(NORMAL, RIGHT, CHANGE);
    TRUER[0] -= CHANGE[0]!;
    TRUER[1] -= CHANGE[1]!;
    TRUER[2] -= CHANGE[2]!;
  }
  (globalThis as unknown as { dbgR?: string }).dbgR = `${TRUER[0]!.toFixed(1)},${TRUER[1]!.toFixed(1)},${TRUER[2]!.toFixed(1)}`;
'''
s=s[:i]+new+s[j:]
s=s.replace('import { linearWork, solveLinearTo, type LinearWork } from "../core/math/flat.ts";',
 'import { linearWork, solve3To, solveLinearTo, type LinearWork } from "../core/math/flat.ts";\nconst NORMAL = new Float64Array(9);\nconst RIGHT = new Float64Array(3);\nconst CHANGE = new Float64Array(3);\nconst TRUER = new Float64Array(3);',1)
io.open(p,'w',encoding='utf8',newline='').write(s)

p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  holdBalance(s, carried.balance, e);\n"
assert s.count(a)==1
s=s.replace(a,a+"  (s.state.plan as unknown as { truer?: unknown; mass?: number }).truer = (globalThis as unknown as { dbgR?: string }).dbgR;\n  (s.state.plan as unknown as { mass?: number }).mass = s.parts().mass;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

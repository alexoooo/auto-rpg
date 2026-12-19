import io
# Debug: the ground force each bearing limb's delivered torques (muscles.pulled) imply, by the solve's own levers: tau = tau0 + S f + A m,
# tau0 the solve's torque less its share's force's part, the share's moment held; f the least-squares force (plan.implied).
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  // The commands: every freedom but a pushed one.\n"
assert s.count(a)==1
s=s.replace(a,"""  { const out: string[] = [];
    for (const limb of bearing) { const share = b.shares[b.bearing.indexOf(limb)]!; const at = patchPlace(limb.work.patch!);
      const N = new Float64Array(9); const y = new Float64Array(3); const f = new Float64Array(3);
      for (const i of limb.memory.channels) { const m = muscles.dynamics.axis(i); const p = muscles.dynamics.pivot(i);
        const d0 = at.x - p[0]; const d1 = at.y - p[1]; const d2 = at.z - p[2];
        const row = [m[1] * d2 - m[2] * d1, m[2] * d0 - m[0] * d2, m[0] * d1 - m[1] * d0];
        const part = row[0]! * share.force.x + row[1]! * share.force.y + row[2]! * share.force.z;
        const rhs = muscles.pulled[i]! - (b.torque[i]! - part);
        for (let r = 0; r < 3; r++) { y[r] += row[r]! * rhs; for (let c = 0; c < 3; c++) N[r * 3 + c] += row[r]! * row[c]!; } }
      const ridge = 1e-6 * (N[0]! + N[4]! + N[8]!) + 1e-12; N[0] += ridge; N[4] += ridge; N[8] += ridge;
      solve3To(N, y, f); out.push(`${f[0]!.toFixed(0)},${f[1]!.toFixed(0)},${f[2]!.toFixed(0)},${share.force.y.toFixed(0)}`); }
    (globalThis as unknown as { dbgI?: string }).dbgI = out.join("|"); }
"""+a)
s=s.replace('import { linearWork, solveLinearTo, type LinearWork } from "../core/math/flat.ts";','import { linearWork, solve3To, solveLinearTo, type LinearWork } from "../core/math/flat.ts";')
io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  holdBalance(s, carried.balance, e);\n"
assert s.count(a)==1
s=s.replace(a,a+"  (s.state.plan as unknown as { implied?: unknown }).implied = (globalThis as unknown as { dbgI?: string }).dbgI;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

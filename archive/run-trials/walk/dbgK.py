import io
# Debug: the bearing knee's net torque from the top down. The solve leaves the one bearing limb's knee (pivot, axis, sign,
# delivered torque) on globalThis; the next sense sums over every segment above it (all but that leg's shank and foot) the
# rate of its momentum's moment about the knee less gravity's, by finite differences over the step (reading.knee).
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  // The commands: every freedom but a pushed one.\n",
"""  { const G = globalThis as unknown as { dbgKnee?: unknown }; G.dbgKnee = undefined;
    if (bearing.length === 1) for (const i of bearing[0]!.memory.channels) { const ch = muscles.channels[i]!; if (!ch.name.startsWith("knee")) continue;
      G.dbgKnee = { side: ch.name.includes(".left") ? "left" : "right", pivot: [...muscles.dynamics.pivot(i)], axis: [...muscles.dynamics.axis(i)],
        sign: ch.dof.sign, pulled: muscles.pulled[i]!, asked: b.torque[i]! }; }
  }
  // The commands: every freedom but a pushed one.
""")])
edit('src/control/balance/sense.ts', [
("import { angularMomentumToRef, massCentreToRef,", "import { centreOfToRef, angularMomentumToRef, massCentreToRef,"),
("  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);\n",
"""  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);
  { const G = globalThis as unknown as { dbgKnee?: { side: string; pivot: number[]; axis: number[]; sign: number; pulled: number; asked: number }; dbgPrev?: Map<string, number[]> };
    const k = G.dbgKnee; const prev = G.dbgPrev; const next = new Map<string, number[]>(); const dt = 1 / 120;
    let mx = 0; let my = 0; let mz = 0; let full = prev !== undefined && k !== undefined;
    for (const g of segments) { const name = g.spec.name; const c = centreOfToRef(g, new Vector3()); const lv = new Vector3(); g.body.linearVelocityToRef(lv);
      const w = new Vector3(); g.body.angularVelocityToRef(w); const q = new Quaternion(); Quaternion.InverseToRef(g.pose.rotation, q); const lo = w.applyRotationQuaternionToRef(q, new Vector3());
      const T = g.rigid.tensor; const hl = new Vector3(T[0] * lo.x + T[3] * lo.y + T[4] * lo.z, T[3] * lo.x + T[1] * lo.y + T[5] * lo.z, T[4] * lo.x + T[5] * lo.y + T[2] * lo.z);
      const h = hl.applyRotationQuaternionToRef(g.pose.rotation, new Vector3()); next.set(name, [lv.x, lv.y, lv.z, h.x, h.y, h.z]);
      if (!full || !k) continue; if (new RegExp(`^(shank|foot|toe|heel|sole).*\\\\.${k.side}$`).test(name)) continue; const o = prev!.get(name); if (!o) { full = false; continue; }
      const m = g.rigid.mass; const fx = m * (lv.x - o[0]!) / dt; const fy = m * ((lv.y - o[1]!) / dt + 9.81); const fz = m * (lv.z - o[2]!) / dt;
      const rx = c.x - k.pivot[0]!; const ry = c.y - k.pivot[1]!; const rz = c.z - k.pivot[2]!;
      mx += ry * fz - rz * fy + (h.x - o[3]!) / dt; my += rz * fx - rx * fz + (h.y - o[4]!) / dt; mz += rx * fy - ry * fx + (h.z - o[5]!) / dt; }
    G.dbgPrev = next;
    (reading as unknown as { knee?: string }).knee = full && k ? `${(mx * k.axis[0]! + my * k.axis[1]! + mz * k.axis[2]!).toFixed(1)},${k.pulled.toFixed(1)},${k.asked.toFixed(1)},${k.sign},${k.side}` : ""; }
""")])
s=io.open('src/control/balance/sense.ts',encoding='utf8',newline='').read()
s='import { Quaternion, Vector3 } from "../../core/math/vector.ts";\n'+s
io.open('src/control/balance/sense.ts','w',encoding='utf8',newline='').write(s)

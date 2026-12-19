import io
# Debug: the solve's prediction (the root centre's acceleration x[3..5], the ground force its solution needs W[3..5], the one
# bearing knee's acceleration) left on globalThis; the next sense reads what happened over the step (reading.predicted).
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [("  // The commands: every freedom but a pushed one.\n",
"""  { const G = globalThis as unknown as { dbgX?: number[] }; let knee = NaN; let speed = NaN;
    if (bearing.length === 1) for (const i of bearing[0]!.memory.channels) if (muscles.channels[i]!.name.startsWith("knee")) { knee = x[6 + i]!; speed = muscles.speed(i) * muscles.channels[i]!.dof.sign; }
    G.dbgX = [b.x[3]!, b.x[4]!, b.x[5]!, b.W[3]!, b.W[4]!, b.W[5]!, knee, speed, bearing.length]; }
  // The commands: every freedom but a pushed one.
""")])
edit('src/control/balance/sense.ts', [
("  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);\n",
"""  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);
  { const G = globalThis as unknown as { dbgX?: number[]; dbgXprev?: number[] }; const lv = new Vector3(); pelvis.body.linearVelocityToRef(lv);
    const now = [lv.x, lv.y, lv.z, reading.velocity.x, reading.velocity.y, reading.velocity.z]; const o = G.dbgXprev; const X = G.dbgX; const dt = 1 / 120;
    (reading as unknown as { predicted?: string }).predicted = o && X ? [X[0]!, X[1]!, X[2]!, (now[0]! - o[0]!) / dt, (now[1]! - o[1]!) / dt, (now[2]! - o[2]!) / dt,
      X[4]!, mass * ((now[4]! - o[4]!) / dt + 9.81), X[6]!, X[7]!, X[8]!].map((n) => n.toFixed(2)).join(",") : "";
    G.dbgXprev = now; }
""")])
s=io.open('src/control/balance/sense.ts',encoding='utf8',newline='').read()
if 'import { Quaternion, Vector3 }' not in s and 'import { Vector3 }' not in s:
    s='import { Vector3 } from "../../core/math/vector.ts";\n'+s
io.open('src/control/balance/sense.ts','w',encoding='utf8',newline='').write(s)

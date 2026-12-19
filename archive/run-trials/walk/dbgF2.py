import io
# Debug: each foot's acceleration at its sole's middle and its spin's, over the step (reading.footAcc: left|right, each ax,ay,az,|alpha|,alpha about the across axis).
p='src/control/balance/sense.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  angularMomentumToRef(segments, reading.centre, reading.velocity, reading.momentum, p, v, turn, target);\n"
assert s.count(a)==1
s=s.replace(a,a+"""  { const G = globalThis as unknown as { dbgF?: Map<string, number[]> }; const prev = G.dbgF; const next = new Map<string, number[]>(); const out: string[] = []; const dt = 1 / 120;
    for (const foot of feet) { const lin = new Vector3(); const ang = new Vector3(); const askedAt = (reading.ends as unknown as Record<string, { asked?: { at: Vector3 }; load: number }>)[foot.name]?.asked?.at; motionAtToRef(foot.segment, askedAt && askedAt.lengthSquared() > 0 ? askedAt : foot.middle, lin, ang); const now = [lin.x, lin.y, lin.z, ang.x, ang.y, ang.z];
      next.set(foot.name, now); const o = prev?.get(foot.name); if (!o) { out.push(""); continue; }
      const al = [(now[3]! - o[3]!) / dt, (now[4]! - o[4]!) / dt, (now[5]! - o[5]!) / dt];
      out.push(foot.name + ":" + [(now[0]! - o[0]!) / dt, (now[1]! - o[1]!) / dt, (now[2]! - o[2]!) / dt, Math.hypot(...al), Math.hypot(now[3]!, now[4]!, now[5]!)].map((n) => n.toFixed(2)).join(",")); }
    G.dbgF = next; (reading as unknown as { footAcc?: string }).footAcc = out.join("|"); }
""")
s=s.replace('import { angularMomentumToRef, massCentreToRef,','import { motionAtToRef, angularMomentumToRef, massCentreToRef,')
if 'import { Quaternion, Vector3 }' not in s and 'import { Vector3 }' not in s:
    s='import { Vector3 } from "../../core/math/vector.ts";\n'+s
io.open(p,'w',encoding='utf8',newline='').write(s)

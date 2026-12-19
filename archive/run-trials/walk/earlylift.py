import io
p='src/control/swing-path.ts'; s=io.open(p,encoding='utf8',newline='').read()
reps=[("  point: Vector3, velocity: Vector3, accel: Vector3, work: Vector3,\n): void {\n  const dx = to[0] - from.x;",
       "  point: Vector3, velocity: Vector3, accel: Vector3, work: Vector3, early = false,\n): void {\n  const dx = to[0] - from.x;"),
      ("  const bump = 16 * tau * tau * (1 - tau) * (1 - tau);\n  const dbump = 32 * tau * (1 - tau) * (1 - 2 * tau) / T;\n  const ddbump = tau < 1 ? 32 * (1 - 6 * tau + 6 * tau * tau) / (T * T) : 0;\n",
       "  const c = 27 / 4;\n"
       "  const bump = early ? c * tau * (1 - tau) * (1 - tau) : 16 * tau * tau * (1 - tau) * (1 - tau);\n"
       "  const dbump = early ? c * (1 - tau) * (1 - 3 * tau) / T : 32 * tau * (1 - tau) * (1 - 2 * tau) / T;\n"
       "  const ddbump = tau < 1 ? (early ? c * (6 * tau - 4) : 32 * (1 - 6 * tau + 6 * tau * tau)) / (T * T) : 0;\n")]
for a,b in reps:
    assert s.count(a)==1, a
    s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  swingPathToRef(from, swing.to, swing.lift, bow, tau, T, eased, ds, dds, path, along, accel, progress);\n"
assert s.count(a)==1
s=s.replace(a,"  swingPathToRef(from, swing.to, swing.lift, bow, tau, T, eased, ds, dds, path, along, accel, progress, \"flies\" in swing && swing.flies !== undefined);\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

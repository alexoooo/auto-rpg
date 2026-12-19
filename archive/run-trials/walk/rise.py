import io, sys
rise = sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
reps=[("function springOf(r: Vector3, u: Vector3, sole: FootState, held: { rest?: number; capped?: boolean }): { a: [number, number, number]; unloaded: boolean } {",
       "function springOf(\n  r: Vector3, u: Vector3, sole: FootState, held: { rest?: number; capped?: boolean; top?: number }, g: number,\n): { a: [number, number, number]; unloaded: boolean } {"),
      ("    held.capped = true;\n  }\n  const rest = held.rest! * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);\n  const w = Math.PI / RUN_SPRING.seconds;\n",
       "    held.capped = true;\n    held.top = r.y;\n  }\n  const w = Math.PI / RUN_SPRING.seconds;\n"
       "  // Lengthening, its rest is as long as gives back the rise a run's flight takes off at (`RUN_SPRING.rise`) at the height it\n"
       "  // landed at: what the spring holds, w^2 (rest - length)^2 / 2, is the energy the body owes there.\n"
       "  const owed = g * (held.top! - r.y) + (RUN_SPRING.rise * RUN_SPRING.rise - u.y * u.y) / 2;\n"
       "  const rest = rate > 0 ? Math.max(held.rest!, length + Math.sqrt(Math.max(2 * owed, 0)) / w) : held.rest!;\n"),
      ("springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }) : null;",
       "springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }, gravityOf(s)) : null;"),
      ("damping: 0.1, thrust: 0.04, margin: 0 };", "damping: 0.1, thrust: 0.04, margin: 0, rise: " + rise + " };")]
for a,b in reps:
    assert s.count(a)==1, a
    s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

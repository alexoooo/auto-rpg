import io,sys
k=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("? springOf(r, u, bearing, plan as unknown as { rest?: number }) : null;", "? springOf(r, u, bearing, plan as unknown as { rest?: number; landed?: number }, swung.launch!) : null;")
rep("function springOf(r: Vector3, u: Vector3, sole: FootState, held: { rest?: number }): { a: [number, number, number]; unloaded: boolean } {",
    "function springOf(r: Vector3, u: Vector3, sole: FootState, held: { rest?: number; landed?: number }, launch: number):\n  { a: [number, number, number]; unloaded: boolean } {")
rep("""  // Lengthening, its rest is longer by its thrust: the work it adds to the bounce.
  const rest = (held.rest ??= length) * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);""","""  // Lengthening, its rest is longer by its thrust (Raibert 1986): the work it adds to the bounce, more by how much less it
  // landed falling than its flight should rise.
  held.landed ??= -u.y;
  const thrust = RUN_SPRING.thrust + RUN_SPRING.height * (launch - held.landed);
  const rest = (held.rest ??= length) * (rate > 0 ? 1 + thrust : 1);""")
rep("const RUN_SPRING = { seconds: 0.18, length: 0.95, damping: 0.1, thrust: 0.02 };","const RUN_SPRING = { seconds: 0.18, length: 0.95, damping: 0.1, thrust: 0.02, height: %s };" % k)
rep("    (plan as unknown as { rest?: number }).rest = RUN_SPRING.length * goal.height;","    (plan as unknown as { rest?: number }).rest = RUN_SPRING.length * goal.height;\n    (plan as unknown as { landed?: number }).landed = undefined;")
io.open(p,'w',encoding='utf8',newline='').write(s)

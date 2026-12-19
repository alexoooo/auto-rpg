import io,sys
k=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }) : null;","? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean; base?: number; landed?: number }) : null;")
rep("held: { rest?: number; capped?: boolean }): { a:", "held: { rest?: number; capped?: boolean; base?: number; landed?: number }): { a:")
rep("""  if (held.capped === undefined) {""","""  // Lengthening, it pushes back to its rest as the run's height sets it, on by `RUN_SPRING.low` of how far under that it landed.
  held.base ??= held.rest ?? length;
  held.landed ??= r.y;
  if (held.capped === undefined) {""")
rep("""  const rest = held.rest! * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);""","""  const rest = rate > 0 ? held.base * (1 + RUN_SPRING.thrust) + RUN_SPRING.low * Math.max(held.base - held.landed, 0) : held.rest!;""")
rep("""    (plan as unknown as { capped?: boolean }).capped = undefined;""","""    (plan as unknown as { capped?: boolean }).capped = undefined;
    (plan as unknown as { base?: number }).base = undefined;
    (plan as unknown as { landed?: number }).landed = undefined;""")
rep("margin: 0.02 };","margin: 0.02, low: %s };" % k)
io.open(p,'w',encoding='utf8',newline='').write(s)

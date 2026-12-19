import io,sys
f=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }) : null;","? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean; base?: number }) : null;")
rep("held: { rest?: number; capped?: boolean }): { a:", "held: { rest?: number; capped?: boolean; base?: number }): { a:")
rep("""  if (held.capped === undefined) {""","""  held.base ??= held.rest ?? length;
  if (held.capped === undefined) {""")
rep("""  const rest = held.rest! * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);""","""  // Lengthening, it pushes back toward its rest as the run's height sets it, by `RUN_SPRING.back` of what the cap took off it.
  const rest = rate > 0 ? (held.rest! + RUN_SPRING.back * (held.base - held.rest!)) * (1 + RUN_SPRING.thrust) : held.rest!;""")
rep("""    (plan as unknown as { capped?: boolean }).capped = undefined;""","""    (plan as unknown as { capped?: boolean }).capped = undefined;
    (plan as unknown as { base?: number }).base = undefined;""")
rep("margin: 0.02 };","margin: 0.02, back: %s };" % f)
io.open(p,'w',encoding='utf8',newline='').write(s)

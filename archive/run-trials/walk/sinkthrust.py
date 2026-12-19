import io,sys
k=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("held: { rest?: number; capped?: boolean }): { a:", "held: { rest?: number; capped?: boolean; base?: number; lowest?: number }): { a:")
rep("""  const rest = held.rest! * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);""","""  // Lengthening, it pushes back to its rest as the run's height sets it, and on by `RUN_SPRING.sink` of how far it sank under it.
  held.base ??= held.rest!;
  held.lowest = Math.min(held.lowest ?? length, length);
  const rest = rate > 0 ? held.base * (1 + RUN_SPRING.thrust) + RUN_SPRING.sink * Math.max(held.base - held.lowest, 0) : held.rest!;""")
rep("""    (plan as unknown as { capped?: boolean }).capped = undefined;""","""    (plan as unknown as { capped?: boolean }).capped = undefined;
    (plan as unknown as { base?: number }).base = undefined;
    (plan as unknown as { lowest?: number }).lowest = undefined;""")
rep("margin: 0.02 };","margin: 0.02, sink: %s };" % k)
io.open(p,'w',encoding='utf8',newline='').write(s)

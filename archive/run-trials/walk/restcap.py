import io,sys
m=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const rest = (held.rest ??= length) * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);"""
b="""  // It starts no more than `RUN_SPRING.margin` compressed: a stance the run takes over mid-way from the walk's, or one landed
  // low, is not thrown up at once.
  if (held.capped === undefined) {
    held.rest = Math.min(held.rest ?? length, length + RUN_SPRING.margin);
    held.capped = true;
  }
  const rest = held.rest! * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);"""
assert s.count(a)==1; s=s.replace(a,b)
s=s.replace("held: { rest?: number }", "held: { rest?: number; capped?: boolean }")
s=s.replace("plan as unknown as { rest?: number }) : null;", "plan as unknown as { rest?: number; capped?: boolean }) : null;")
a="""    (plan as unknown as { rest?: number }).rest = RUN_SPRING.length * goal.height;"""
assert s.count(a)==1; s=s.replace(a, a+"\n    (plan as unknown as { capped?: boolean }).capped = undefined;")
s=s.replace("thrust: 0.02 };","thrust: 0.02, margin: %s };" % m)
io.open(p,'w',encoding='utf8',newline='').write(s)

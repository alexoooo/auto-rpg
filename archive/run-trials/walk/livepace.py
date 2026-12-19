import io
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="""  const was = step.underway;
  if ((halted || turned) && was.phase === "shift" && was.whose !== "asked" && !recovering(was)) {
    step.underway = { phase: "stand", whose: was.whose, swing: was.swing };
  }
"""
b=a+"""  {
    const st = step.striding;
    const lx = walk ? walk[0] : 0;
    const lz = walk ? walk[1] : 0;
    if (st && was.phase === "swing" && fliesOn(was.swing) && lx * st[0] + lz * st[1] < st[0] * st[0] + st[1] * st[1]) step.striding = [lx, lz];
  }
"""
assert s.count(a)==1
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

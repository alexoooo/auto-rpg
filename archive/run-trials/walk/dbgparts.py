import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const ax = sprung ? fx + sprung.a[0] + back * Math.sin(goal.heading) : walkX;"""
b=a+"""
  { const hx = Math.sin(goal.heading), hz = Math.cos(goal.heading);
    (plan as unknown as { dbg?: number[] }).dbg = sprung ? [+(fx * hx + fz * hz).toFixed(2), +(sprung.a[0] * hx + sprung.a[2] * hz).toFixed(2), +back.toFixed(2),
      +((r.x - bearing!.middle.x) * hx + (r.z - bearing!.middle.z) * hz).toFixed(3)] : []; }"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

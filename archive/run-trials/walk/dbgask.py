import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const ay = sprung ?"""
b="""  { const hx = Math.sin(goal.heading), hz = Math.cos(goal.heading);
    (plan as unknown as { dbg?: number[] }).dbg = sprung ? [+(ax * hx + az * hz).toFixed(2), +(sprung.a[0] * hx + sprung.a[2] * hz).toFixed(2), +back.toFixed(2), +(ay + gravityOf(s)).toFixed(2)] : []; }
""" + a
assert s.count(a)==1
i=s.index(a); j=s.index("\n", s.index("const az = sprung", i))
s=s[:j+1]+b.replace(a,"")+s[j+1:]
io.open(p,'w',encoding='utf8',newline='').write(s)

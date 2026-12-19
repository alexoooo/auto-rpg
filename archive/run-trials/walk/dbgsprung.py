import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  if (underway.phase === "swing" && (sprung ?"""
b="""  (plan as unknown as { dbg?: (number | string)[] }).dbg = [flying ? 1 : 0, underway.phase, underway.phase === "swing" && underway.flown ? 1 : 0,
    bearing === null ? "nobear" : bearing.name, sprung ? 1 : 0, sprung?.unloaded ? 1 : 0, +u.y.toFixed(2)];
""" + a
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

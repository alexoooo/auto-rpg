import io, sys
lead = sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }) : null;"
b=f"? springOf(LED.copyFrom(u).scaleInPlace({lead}).addInPlace(r), u, bearing, plan as unknown as {{ rest?: number; capped?: boolean }}) : null;"
assert s.count(a)==1; s=s.replace(a,b)
a="const RUN_SPRING ="
b="const LED = new Vector3();\n" + a
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

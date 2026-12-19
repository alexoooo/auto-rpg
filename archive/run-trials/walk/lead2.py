import io, sys
lead = sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  const sprung = flying && underway.phase === \"swing\" && !underway.flown && bearing !== null\n    ? springOf(r, u, bearing, plan as unknown as { rest?: number; capped?: boolean }) : null;"
assert s.count(a)==1, "sprung"
b=a.replace("const sprung", "const sprungNow") + f"""
  const sprung = sprungNow && bearing ? {{ unloaded: sprungNow.unloaded,
    a: springOf(LED.copyFrom(u).scaleInPlace({lead}).addInPlace(r), u, bearing, plan as unknown as {{ rest?: number; capped?: boolean }}).a }} : null;"""
s=s.replace(a,b)
a="const RUN_SPRING ="
b="const LED = new Vector3();\n" + a
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

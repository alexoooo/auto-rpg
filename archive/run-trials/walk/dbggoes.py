import io
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  const stance = Math.max(T - FLIGHT_SECONDS, 0);\n"
assert s.count(a)==1
s=s.replace(a, a+"  (globalThis as unknown as { dbgGoes?: number[] }).dbgGoes = [p, v, goes, ramp];\n")
io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  holdBalance(s, carried.balance, e);\n"
assert s.count(a)==1
s=s.replace(a, a+"  (s.state.plan as unknown as { goes?: number[] }).goes = (globalThis as unknown as { dbgGoes?: number[] }).dbgGoes;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

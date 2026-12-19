import io
p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  holdBalance(s, carried.balance, e);\n"
assert s.count(a)==1
s=s.replace(a, a+"  (s.state.plan as unknown as { aimc?: unknown }).aimc = `${s.work.aim.centre.x.toFixed(2)},${s.work.aim.centre.y.toFixed(2)},${s.work.aim.centre.z.toFixed(2)}`;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

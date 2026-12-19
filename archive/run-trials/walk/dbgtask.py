import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  holdBalance(s, carried.balance, e);\n"
assert s.count(a)==1
s=s.replace(a, a+"  (s.state.plan as unknown as { tasks?: string }).tasks = s.work.tasks.map((t) => (t.on ? (t.bearing ? \"B\" : \"S\") : \"-\")).join(\"\");\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

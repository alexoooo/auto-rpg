import io
p='src/control/balance/sense.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="(globalThis as unknown as { dbgL?: string }).dbgL = ["
assert s.count(a)==1
s=s.replace(a,"(reading as unknown as { groups?: string }).groups = (globalThis as unknown as { dbgL?: string }).dbgL = [")
io.open(p,'w',encoding='utf8',newline='').write(s)

import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("const WEIGHT = { foot: 1e-4, ahead: 1e-2,", "const WEIGHT = { foot: 1e-4, ahead: 1e3,")
ed("  if (bearsNow(limb)) {\n    TASK6[0]", "  if (bearsNow(limb) && ahead.every((a) => Number.isNaN(a))) {\n    TASK6[0]")
io.open(p,'w',encoding='utf8',newline='').write(s)

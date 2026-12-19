import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("const TASK6 = new Float64Array(6);\n", "const TASK6 = new Float64Array(6);\nlet HELD_ON = false;\n")
ed("  const base = baseRows(b, muscles, work, ask);\n", "  HELD_ON = ask.ankle;\n  const base = baseRows(b, muscles, work, ask);\n")
ed("  if (bearsNow(limb) && ahead.every((a) => Number.isNaN(a))) {\n    TASK6[0]", "  if (HELD_ON && bearsNow(limb) && ahead.every((a) => Number.isNaN(a))) {\n    TASK6[0]")
io.open(p,'w',encoding='utf8',newline='').write(s)

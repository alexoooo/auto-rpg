import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("    patches[k] = bearing[k]!.work.patch!;\n", "    const patch = bearing[k]!.work.patch!;\n    patches[k] = patch.kind === \"sole\" ? { ...patch, hold: UNHELD } : patch;\n")
ed("  groundWrenchWork, patchPlace, prepareGroundWrench,", "  groundWrenchWork, patchPlace, prepareGroundWrench, UNHELD,")
io.open(p,'w',encoding='utf8',newline='').write(s)

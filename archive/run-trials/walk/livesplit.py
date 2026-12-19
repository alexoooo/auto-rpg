import io, sys
mode = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
NARROW = "(st && live && fl && live[0] * st[0] + live[1] * st[1] < st[0] * st[0] + st[1] * st[1] ? [live[0], live[1]] as [number, number] : st)"
edit('src/control/balance/step.ts', """  const was = step.underway;
""", """  const was = step.underway;
  (step as any).live = walk ? [walk[0], walk[1]] : [0, 0];
""")
if mode == 'swing':
    edit('src/control/balance/swing.ts', "    const ask = state.step.striding;\n",
         "    const st = state.step.striding;\n    const live = (state.step as any).live as [number, number] | undefined;\n    const fl = true;\n    const ask = " + NARROW + ";\n")
if mode == 'replan':
    edit('src/control/balance/step.ts', "    const striding = step.striding;\n",
         "    const st = step.striding;\n    const live = (step as any).live as [number, number] | undefined;\n    const fl = fliesOn(own);\n    const striding = " + NARROW + ";\n")

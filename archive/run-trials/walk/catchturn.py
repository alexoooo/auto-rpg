import io
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/balance/step.ts', """        ? null
        : recoveryStep(s, { recovery, holding: hold, under: null });
      if (caught) {""", """        ? null
        : recoveryStep(s, { recovery, holding: going || flies ? hold : feet.filter((f) => f.side === step.stride), under: null });
      if (caught) {""")

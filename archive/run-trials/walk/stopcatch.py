import io
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/balance/step.ts', """      const caught = reach || quick || flies || !unheld(s, hold, recovery.margin + assistMargin)
        ? null""", """      const caught = !going && !flies ? recoveryStep(s, { recovery, holding: hold, under: null }) : reach || quick || flies || !unheld(s, hold, recovery.margin + assistMargin)
        ? null""")

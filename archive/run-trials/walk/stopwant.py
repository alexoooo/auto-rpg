import io
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/balance/step.ts', "      const caught = (going || flies) && (", "      const caught = (going && wanted > 0 || flies) && (")
edit('src/control/balance/step.ts', "holding: going || flies ? hold :", "holding: going && wanted > 0 || flies ? hold :")

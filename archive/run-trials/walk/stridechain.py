import io
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/balance/carry.ts', "    stood.stepped = true;", "    stood.stepped = stood.stepped || stood.held || step.striding !== null;")

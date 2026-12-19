import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [("    const below = Math.sqrt(Math.max(reach * reach - ahead * ahead - lat * lat, 0));",
"""    const below = Math.sqrt(Math.max(reach * reach - ahead * ahead - lat * lat, 0));
    (state.plan as unknown as { hold?: string }).hold = `${foot.name}|${ahead.toFixed(3)}|${((sole.x - c.x) * hx + (sole.z - c.z) * hz).toFixed(3)}|${(sole.y - c.y).toFixed(3)}|${(-below).toFixed(3)}|${reach.toFixed(3)}`;""")])

import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("  const launches = sprung ? sprung.unloaded && u.y > 0 : leaving",
 "  const launches = sprung ? sprung.unloaded && u.y > 0 && past >= 0 : leaving"),
])

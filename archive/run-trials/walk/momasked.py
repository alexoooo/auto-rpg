import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  const runs = asked < speed ? 0 : Math.min(RUN_MOMENTUM.rate * (hypot(v.x, v.z) - RUN_MOMENTUM.from), RUN_MOMENTUM.most);""",
 """  const runs = Math.min(Math.max(RUN_MOMENTUM.rate * (Math.min(speed, asked) - RUN_MOMENTUM.from), 0), RUN_MOMENTUM.most);"""),
])

import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  return Math.min(RUN_MOMENTUM.rate * (hypot(v.x, v.z) - RUN_MOMENTUM.from), RUN_MOMENTUM.most) - carries;""",
 """  const target = brakeOf(s, goal, under) < 0 ? 0 : Math.min(RUN_MOMENTUM.rate * (hypot(v.x, v.z) - RUN_MOMENTUM.from), RUN_MOMENTUM.most);
  return target - carries;"""),
])

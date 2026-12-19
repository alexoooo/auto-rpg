import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  return Math.min(RUN_MOMENTUM.rate * (hypot(v.x, v.z) - RUN_MOMENTUM.from), RUN_MOMENTUM.most) - carries;""",
 """  const pace = Math.min(hypot(v.x, v.z), goal.walk ? hypot(goal.walk[0], goal.walk[1]) : 0);
  return Math.min(RUN_MOMENTUM.rate * (pace - RUN_MOMENTUM.from), RUN_MOMENTUM.most) - carries;"""),
])

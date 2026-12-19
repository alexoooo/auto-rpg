import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);""",
 """  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);
  (globalThis as unknown as { dbgLever?: number }).dbgLever = moved;"""),
("""  const sprung = sprungNow && bearing
    ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }
    : null;""",
 """  const sprung = sprungNow && bearing
    ? { unloaded: sprungNow.unloaded, a: aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }
    : null;
  (plan as unknown as { brk?: string }).brk = sprungNow ? [lean, pelvisLean(s, goal.heading), owed, (globalThis as unknown as { dbgLever?: number }).dbgLever ?? NaN, pushOf(s, goal, balance)[2]].map((x) => x.toFixed(3)).join("|") : "";"""),
])

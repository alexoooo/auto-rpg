import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  return Math.min(goes - v, 0) / swing.seconds;""",
 """  const back = Math.max(-pelvisLean(s, goal.heading), 0);
  return Math.max(Math.min(goes - v, 0) / swing.seconds, -9.81 * Math.tan(back));"""),
])

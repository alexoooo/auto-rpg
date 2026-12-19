import io, sys
at = sys.argv[1] if len(sys.argv) > 1 else "toe"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
reach = "((bearing.ends.front.middle.x - bearing.middle.x) * sin(goal.heading) + (bearing.ends.front.middle.z - bearing.middle.z) * cos(goal.heading)) * (1 - SOLE_MARGIN)" if at == "toe" else at
edit('src/control/balance/carry.ts', [
("""  const launches = sprung ? sprung.unloaded && u.y > 0 : leaving && (r.y >= high && (vy >= launch || peaked) || reached);""",
 """  const propped = sprung !== null && bearing !== null && brakeOf(s, goal, swung!) < 0 && pastSole(s, bearing) > REACH;
  const launches = sprung ? sprung.unloaded && u.y > 0 || propped : leaving && (r.y >= high && (vy >= launch || peaked) || reached);""".replace("REACH", reach)),
])

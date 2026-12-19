import io, sys
k = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("""  swingWayToRef(swing, underway.time, progress);""",
 """  swingWayToRef(fliesOn(swing) ? { ...swing, seconds: swing.seconds * KK } : swing, underway.time, progress);""".replace("KK", k)),
])

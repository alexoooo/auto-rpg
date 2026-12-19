import io, sys
cap = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,
): [number, number, number] {""", """  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number, most = RUN_LINE.most,
): [number, number, number] {"""),
("""  const lever = Math.min(Math.max(moved, -RUN_LINE.most), RUN_LINE.most);""", """  const lever = Math.min(Math.max(moved, -most), most);"""),
("""aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading) }""",
 """aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading, lean < 0 ? CAP : RUN_LINE.most) }""".replace("CAP", cap)),
])

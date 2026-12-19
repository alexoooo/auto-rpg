import io, sys
K = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/carry.ts'
edit(p, """  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number,
): [number, number, number] {
  const lead = RUN_SPRING.ahead;""", """  a: [number, number, number], r: Vector3, u: Vector3, sole: FootState, owed: number, mass: number, heading: number, over = 0,
): [number, number, number] {
  const lead = Math.max(RUN_SPRING.ahead - """ + K + """ * over, -0.05);""")
edit(p, "aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading)",
        "aimedAhead(sprungNow.a, r, u, bearing, owed, s.parts().mass, goal.heading, slowing)")

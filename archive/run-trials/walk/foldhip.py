import io, sys
k = sys.argv[1] if len(sys.argv) > 1 else "0"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/balance.ts', [("    foldFoot(s, aloft, work, dt);", "    foldFoot(s, aloft, work, dt, s.state.reading.centre, s.state.reading.velocity);")])
edit('src/control/balance/swing.ts', [
("export function foldFoot(body: BalanceBody, aloft: Swinging, work: BalanceWork, dt: number): void {",
 "export function foldFoot(body: BalanceBody, aloft: Swinging, work: BalanceWork, dt: number, c: Vector3, cv: Vector3): void {"),
("""  task.linear.set(-gain.rate * task.linear.x,
    gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y) - gain.rate * task.linear.y,
    -gain.rate * task.linear.z);""",
"""  const hip = foot.memory.hip;
  task.linear.set(gain.error * (c.x + hip.x - %s * cv.x - sole.x) + gain.rate * (cv.x - task.linear.x),
    gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y) - gain.rate * task.linear.y,
    gain.error * (c.z + hip.z - %s * cv.z - sole.z) + gain.rate * (cv.z - task.linear.z));""" % (k, k)),
])

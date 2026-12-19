# The held flying swing lands for the pace asked now (the goal's walk), not the one its stride was planned at.
import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("  body: BalanceBody, state: BalanceState, underway: Swinging, work: BalanceWork, heading: number, dt: number,\n): boolean {",
 "  body: BalanceBody, state: BalanceState, underway: Swinging, work: BalanceWork, heading: number, dt: number,\n  walk: readonly [number, number] | null = null,\n): boolean {"),
("    const ask = state.step.striding;\n", "    const ask = walk ?? state.step.striding;\n"),
])
edit('src/control/balance/balance.ts', [
("landingHeading(otherFoot(feet, swinging.swing.foot), heading), dt)) {",
 "landingHeading(otherFoot(feet, swinging.swing.foot), heading), dt, goal.walk ?? null)) {"),
])

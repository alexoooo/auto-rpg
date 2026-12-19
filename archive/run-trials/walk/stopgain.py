# A stop's flying steps land further ahead: the pace owed's gain K where it slows (goes below the speed), RAIBERT.gain where it
# speeds up; with PAIR, its stance's thrust raised PAIR per m of that extra landing, to hold the pitch it takes back (the map).
import io, os
K=os.environ.get('K','0.15'); PAIR=float(os.environ.get('PAIR','0'))
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', [
("  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - RAIBERT.gain * (goes - v), -0.5 * r), r);",
 "  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - (goes < v ? %s : RAIBERT.gain) * (goes - v), -0.5 * r), r);" % K),
])
edit('src/control/balance/swing.ts', [
("    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);",
 "    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - (goes < speed ? %s : RAIBERT.gain) * (goes - speed), 0), 0.5 * reach);\n"
 "    (state.plan as unknown as { extra?: number }).extra = goes < speed ? (%s - RAIBERT.gain) * (speed - goes) : 0;" % (K, K)),
])
if PAIR:
    edit('src/control/balance/carry.ts', [
    ("function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number):",
     "function springOf(r: Vector3, u: Vector3, sole: FootState, plan: PlanState, height: number, dP = 0):"),
    ("  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);",
     "  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust + dP : 1);"),
    ("    ? springOf(r, u, bearing, plan, goal.height) : null;",
     "    ? springOf(r, u, bearing, plan, goal.height, %g * ((plan as unknown as { extra?: number }).extra ?? 0)) : null;" % PAIR),
    ])

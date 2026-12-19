import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
('import { fliesOn, LEAST_HEIGHT, named, otherFoot } from "./step.ts";',
 'import { fliesOn, LEAST_HEIGHT, named, otherFoot, runGoes } from "./step.ts";'),
("""/** The pelvis's turn and its up (`pelvisLean`): scratch. */""",
 """/** The acceleration along the heading a flying stance is asked to brake by, m/s^2: none while the pace holds or gains. */
function brakeOf(s: CarryPiece, goal: BalanceGoal, swing: { readonly seconds: number }): number {
  const hx = sin(goal.heading);
  const hz = cos(goal.heading);
  const v = s.state.reading.velocity.x * hx + s.state.reading.velocity.z * hz;
  const p = goal.walk ? goal.walk[0] * hx + goal.walk[1] * hz : 0;
  const goes = runGoes(s.work.stepTuning, p, v, swing.seconds);
  return Math.min(goes - v, 0) / swing.seconds;
}

/** The pelvis's turn and its up (`pelvisLean`): scratch. */"""),
])

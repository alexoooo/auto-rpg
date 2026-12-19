import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', [("\nconst FLIGHT_SECONDS = 0.1;", "\nexport const FLIGHT_SECONDS = 0.1;")])
edit('src/control/balance/balance.ts', [("    foldFoot(s, aloft, work, dt);", "    foldFoot(s, s.state, aloft, work, dt);")])
edit('src/control/balance/swing.ts', [
('import { fliesOn, named, otherFoot } from "./step.ts";', 'import { FLIGHT_SECONDS, fliesOn, named, otherFoot } from "./step.ts";'),
("""/**
 * A flying step's trailing foot in flight (`StepState.aloft`): its sole drawn up to its shank's length over the ground it
 * left, the knee folded, held where it left the ground across it, taken up critically damped at the swing's constant, its
 * turn held; its swing's time goes on from its take-off, where its path begins (`FootMemory.left`).
 */
export function foldFoot(body: BalanceBody, aloft: Swinging, work: BalanceWork, dt: number): void {""",
"""/**
 * A flying step's trailing foot in flight (`StepState.aloft`): its sole drawn up to its shank's length over the ground it
 * left, the knee folded, carried on with the body behind its centre by what the body goes in a flight (`FLIGHT_SECONDS`),
 * taken up critically damped at the swing's constant, its turn held; its swing's time goes on from its take-off, where its
 * path begins (`FootMemory.left`). Held where it left the ground, the foot was left far behind, and its swing through
 * pitched the trunk back onto the bearing hip's stop.
 */
export function foldFoot(body: BalanceBody, state: BalanceState, aloft: Swinging, work: BalanceWork, dt: number): void {"""),
("""  task.linear.set(-gain.rate * task.linear.x,
    gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y) - gain.rate * task.linear.y,
    -gain.rate * task.linear.z);""",
"""  const { centre: c, velocity: v } = state.reading;
  task.linear.set(gain.error * (c.x - v.x * FLIGHT_SECONDS - sole.x) + gain.rate * (v.x - task.linear.x),
    gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y) - gain.rate * task.linear.y,
    gain.error * (c.z - v.z * FLIGHT_SECONDS - sole.z) + gain.rate * (v.z - task.linear.z));"""),
])

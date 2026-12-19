import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  if (!plan.on || hypot(plan.at.x - c.x, plan.at.y - height, plan.at.z - c.z) > legLength(balance[0]!, null)) {""",
"""  const springs = underway.phase === "swing" && fliesOn(underway.swing) && !underway.flown && balance.length === 1;
  if (springs && plan.on) {
    plan.at.set(c.x, height, c.z);
    plan.velocity.copyFrom(vel);
  }
  if (!plan.on || hypot(plan.at.x - c.x, plan.at.y - height, plan.at.z - c.z) > legLength(balance[0]!, null)) {"""),
])

import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="(sprung ? sprung.unloaded && u.y > 0 :"
b="(sprung ? sprung.unloaded && (u.y > 0 || swingAhead(s, goal, underway, r)) :"
assert s.count(a)==1; s=s.replace(a,b)
a="const RUN_SPRING ="
b="""/** Whether a step's swinging foot is ahead of the centre `r` along the heading: it can land as soon as the body flies. */
function swingAhead(s: CarryPiece, goal: BalanceGoal, underway: StepUnderway, r: Vector3): boolean {
  if (underway.phase !== "swing") return false;
  const foot = s.feet.find((f) => f.name === underway.swing.foot)!;
  return (foot.middle.x - r.x) * Math.sin(goal.heading) + (foot.middle.z - r.z) * Math.cos(goal.heading) > 0;
}

""" + a
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

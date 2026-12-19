import io, sys
at = sys.argv[1] if len(sys.argv) > 1 else "0"
secs = sys.argv[2] if len(sys.argv) > 2 else "seconds.swing"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""  work.patch = task.bearing ? bearingSole(foot, 1 - SOLE_MARGIN) : null;
  work.share = 1;""",
 """  const heelOff = task.bearing && !pose && foot.memory.rolled === null && underway.phase === "swing" && !underway.flown
    && fliesOn(underway.swing) && pastSole(s, foot) > AT;
  if (heelOff) {
    const front = foot.ends.front;
    work.at.copyFrom(front.middle);
    const w = Vector3.Cross(front.axis, Vector3.UpReadOnly);
    work.rows = [[[0, w.x], [1, w.y], [2, w.z]], [[1, 1]], [[3, 1]], [[4, 1]], [[5, 1]]];
    const stop = stopLessSpare(foot.chain[2]!.dofs[0]!.spec, "heel", BALANCE_ANKLE_SPARE);
    aimFreedom(s, foot, muscles, ahead, ankle, stop - muscles.angle(foot.memory.channels[ankle]!), SECS);
  }
  work.patch = task.bearing ? bearingSole(foot, 1 - SOLE_MARGIN) : null;
  work.share = 1;""".replace("AT", at).replace("SECS", secs)),
])

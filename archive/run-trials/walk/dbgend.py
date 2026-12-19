import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [("    task.angular.scaleInPlace(-gain.decay);\n    if (launching(s, foot)) launchFoot(s, foot, task.angular);",
"""    task.angular.scaleInPlace(-gain.decay);
    (s.state.plan as unknown as { end?: string }).end = `${foot.name}|${bearingEnd(foot) ?? "flat"}|${(foot.heel - foot.flat).toFixed(3)}|${foot.memory.rolled ?? "-"}`;
    if (launching(s, foot)) launchFoot(s, foot, task.angular);""")])

import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', [
("""        && (along > top || wanted > top);
      const flies = step.running;""",
 """        && (along > top || wanted > top);
      (s.state.plan as unknown as { run?: string }).run = `${along.toFixed(2)}|${top.toFixed(2)}|${wanted.toFixed(2)}|${step.stride !== null}|${step.running}`;
      const flies = step.running;"""),
])
edit('src/control/balance/carry.ts', [
("""  const owed = sprungNow ? momentumOwed(s, goal, underway) + RUN_LINE.lean * (lean - pelvisLean(s, goal.heading)) : 0;""",
 """  const owed = sprungNow ? momentumOwed(s, goal, underway) + RUN_LINE.lean * (lean - pelvisLean(s, goal.heading)) : 0;
  (plan as unknown as { owed?: string }).owed = sprungNow ? [momentumOwed(s, goal, underway), RUN_LINE.lean * (lean - pelvisLean(s, goal.heading)), lean * 57.3, pelvisLean(s, goal.heading) * 57.3].map((x) => x.toFixed(1)).join("|") : "";"""),
])

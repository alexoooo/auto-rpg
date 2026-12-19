import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/motor.ts', [("    const work = servoAsk(driver, command.muscles, servo.goal, seconds, dt, servo.feed);",
"""    { const i = driver.channels.findIndex((c) => c.name === "shoulder.left flexion"); const name = "shoulder.left flexion";
      (globalThis as unknown as { dbgArm?: string }).dbgArm = `${(pose[name] ?? NaN).toFixed(2)}|${driver.angle(i).toFixed(2)}|${state.paths[name] ? "path" : owned(i) ? "effector" : balance.owned[i] ? "solve" : "posture"}|${(standing?.pose?.seconds ?? NaN)}`; }
    const work = servoAsk(driver, command.muscles, servo.goal, seconds, dt, servo.feed);""")])
edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n",
"""  holdBalance(s, carried.balance, e);
  (s.state.plan as unknown as { arm?: unknown }).arm = (globalThis as unknown as { dbgArm?: string }).dbgArm;
""")])

import io, sys
w = sys.argv[1]
only = sys.argv[2] if len(sys.argv) > 2 else ""   # a channel-name filter, e.g. "shoulder|lumbar|thoracic"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
filt = "true" if not only else "/%s/.test(muscles.channels[i]!.name)" % only
edit('src/control/solve.ts', [
("""  yaw: number;
""", """  yaw: number;
  loose: number;
"""),
("""  for (let i = 0; i < n; i++) known[6 + i] = inLimb[i] || work.fixed[i] ? NaN : work.accel[i]!;""",
 """  for (let i = 0; i < n; i++) known[6 + i] = inLimb[i] || work.fixed[i] || (ask.loose > 0 && FILT) ? NaN : work.accel[i]!;""".replace("FILT", filt)),
("""  for (let i = 0; i < n; i++) if (!inLimb[i] && work.fixed[i]) rows = torqueRow(b, rows, muscles, i, work.torque[i]!, 0);
  return rows;""", """  for (let i = 0; i < n; i++) if (!inLimb[i] && work.fixed[i]) rows = torqueRow(b, rows, muscles, i, work.torque[i]!, 0);
  if (ask.loose > 0) for (let i = 0; i < n; i++) if (!inLimb[i] && !work.fixed[i] && FILT) {
    const at = openRow(b, rows++, work.accel[i]!, ask.loose);
    A[at + 6 + i] = 1;
  }
  return rows;""".replace("FILT", filt)),
])
edit('src/control/motor.ts', [("""    yaw: ask.yaw,
""", """    yaw: ask.yaw,
    loose: ask.loose,
"""), ("""        driven.yaw = ask.yaw;
""", """        driven.yaw = ask.yaw;
        driven.loose = ask.loose;
""")])
edit('src/control/balance/state.ts', [("within: false, yaw: 1,", "within: false, yaw: 1, loose: 0,")])
edit('src/control/balance/balance.ts', [("""      s.ask.yaw = stepTuning.flies === true && under.phase === "swing" ? RUN_YAW : 1;""",
"""      s.ask.yaw = stepTuning.flies === true && under.phase === "swing" ? RUN_YAW : 1;
      s.ask.loose = running ? WW : 0;""".replace("WW", w))])

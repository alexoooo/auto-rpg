import io,sys
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
R="(globalThis as unknown as { dbgRun?: boolean }).dbgRun"
mode=sys.argv[1]
HALF=sys.argv[2] if len(sys.argv)>2 else "1"
if mode in ("up01","along10"):
    w = "k === 1 ? 0.1 : 1" if mode=="up01" else "k === 1 ? 1 : 10"
    edit('src/control/solve.ts', [("    const at = openRow(b, rows++, aim - R.bias[r]! / mass, CONTACT ? 1 : WEIGHT.aim);",
      "    const at = openRow(b, rows++, aim - R.bias[r]! / mass, CONTACT ? %s ? %s : 1 : WEIGHT.aim);" % (R, w))])
    edit('src/control/balance/carry.ts', [("  holdBalance(s, carried.balance, e);\n", "  (globalThis as unknown as { dbgRun?: boolean }).dbgRun = s.state.step.running;\n  holdBalance(s, carried.balance, e);\n")])
if mode=="ramp":
    edit('src/control/balance/carry.ts', [("  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust - RUN_BRAKE.thrust * over : 1);",
"""  const P = plan as unknown as { least?: number; sole?: FootState };
  if (P.sole !== sole || rate <= 0) P.least = Math.min(length, plan.rest);
  P.sole = sole;
  const least = P.least ?? length;
  const ramp = plan.rest > least ? Math.min(Math.max((length - least) / (%s * (plan.rest - least)), 0), 1) : 1;
  const rest = plan.rest * (rate > 0 ? 1 + (RUN_SPRING.thrust - RUN_BRAKE.thrust * over) * ramp : 1);""" % HALF)])

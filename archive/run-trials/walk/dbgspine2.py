import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
# after dbgspine.py: add the angle and stops (deg) to each spine entry
edit('src/control/solve.ts', [("""        Math.round(57.3 * Math.min(muscles.angle(i) - sp.min.value, sp.max.value - muscles.angle(i)))]; }) : null; }""",
"""        Math.round(57.3 * Math.min(muscles.angle(i) - sp.min.value, sp.max.value - muscles.angle(i))),
        Math.round(57.3 * muscles.angle(i)), Math.round(57.3 * sp.min.value), Math.round(57.3 * sp.max.value),
        Math.round(57.3 * ((globalThis as unknown as { dbgPose?: Record<string, number> }).dbgPose?.[muscles.channels[i]!.name] ?? NaN))]; }) : null; }""")])
edit('src/control/motor.ts', [("      } else servoed(drives, i, DRIVEN_BY.posture, pose[name] ?? 0, 0, 0, standing?.pose?.seconds ?? NaN, false);",
"""      } else servoed(drives, i, DRIVEN_BY.posture, pose[name] ?? 0, 0, 0, standing?.pose?.seconds ?? NaN, false);
      if (/^(lumbar|thoracic) /.test(name)) ((globalThis as unknown as { dbgPose?: Record<string, number> }).dbgPose ??= {})[name] = path ? NaN : tracked ? 1000 : pose[name] ?? 0;""")])

import io, sys
lo = sys.argv[1] if len(sys.argv) > 1 else "0"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
('import { swingBowToRef, swingPathToRef, sinceLifted, swingWayToRef, wholeSeconds } from "../swing-path.ts";',
 'import { launchedProgressToRef, swingBowToRef, swingPathToRef, sinceLifted, swingWayToRef, wholeSeconds } from "../swing-path.ts";'),
("""  swingWayToRef(swing, underway.time, progress);""",
 """  if (fliesOn(swing) && swing.flight !== undefined) {
    const peak = Math.min(Math.max(1 - swing.flight / T - LO, 0.5), 0.95);
    launchedProgressToRef(tau, peak, progress);
    progress.set(progress.x, progress.y / T, progress.z / (T * T));
  } else swingWayToRef(swing, underway.time, progress);""".replace("LO", lo)),
])

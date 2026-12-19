import io, sys
TAU = sys.argv[1]
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
p = 'src/control/balance/carry.ts'
edit(p, """  const gain = damping(1 / seconds.across, s.work.dt);
  if (underway.phase === "swing") {""", """  const gain = damping(1 / seconds.across, s.work.dt);
  const was = STOOD.get(plan) === true;
  STOOD.set(plan, false);
  if (underway.phase === "swing") {""")
edit(p, """  const [gx, gz] = withinSupport(pressureRegions(balance), goal.centre?.[0] ?? reading.support.x, goal.centre?.[1] ?? reading.support.z, 0);
  reading.place.set(gx, 0, gz);""", """  const regions = pressureRegions(balance);
  const [tx, tz] = withinSupport(regions, goal.centre?.[0] ?? reading.support.x, goal.centre?.[1] ?? reading.support.z, 0);
  const fromX = was ? reading.place.x : r.x;
  const fromZ = was ? reading.place.z : r.z;
  const k = goal.centre ? 1 : Math.min(s.work.dt / """ + TAU + """, 1);
  const [gx, gz] = withinSupport(regions, fromX + (tx - fromX) * k, fromZ + (tz - fromZ) * k, 0);
  STOOD.set(plan, true);
  reading.place.set(gx, 0, gz);""")
edit(p, "const PIVOT_FLOOR = 1e-3;\n", "const PIVOT_FLOOR = 1e-3;\nconst STOOD = new WeakMap<object, boolean>();\n")

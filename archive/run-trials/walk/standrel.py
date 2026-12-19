import io, sys
HOLD, TAU = sys.argv[1], sys.argv[2]
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
p = 'src/control/balance/carry.ts'
edit(p, """  const gain = damping(1 / seconds.across, s.work.dt);
  if (underway.phase === "swing") {""", """  const gain = damping(1 / seconds.across, s.work.dt);
  const standing = underway.phase !== "swing" && underway.phase !== "shift";
  const held = HELD_STAND.get(plan);
  if (!standing) HELD_STAND.set(plan, { fromStep: true, time: -1, x: 0, z: 0 });
  if (underway.phase === "swing") {""")
edit(p, """  const [gx, gz] = withinSupport(pressureRegions(balance), goal.centre?.[0] ?? reading.support.x, goal.centre?.[1] ?? reading.support.z, 0);
  reading.place.set(gx, 0, gz);""", """  const regions = pressureRegions(balance);
  const [mx, mz] = withinSupport(regions, goal.centre?.[0] ?? reading.support.x, goal.centre?.[1] ?? reading.support.z, 0);
  let gx = mx;
  let gz = mz;
  if (!goal.centre && held?.fromStep) {
    if (held.time < 0) { held.time = 0; held.x = r.x; held.z = r.z; }
    held.time += s.work.dt;
    const k = held.time < """ + HOLD + """ ? 0 : Math.min(s.work.dt / """ + TAU + """, 1);
    held.x += (mx - held.x) * k;
    held.z += (mz - held.z) * k;
    if (k === 0) { held.x = r.x; held.z = r.z; }
    [gx, gz] = withinSupport(regions, held.x, held.z, 0);
  }
  reading.place.set(gx, 0, gz);""")
edit(p, "const PIVOT_FLOOR = 1e-3;\n", "const PIVOT_FLOOR = 1e-3;\nconst HELD_STAND = new WeakMap<object, { fromStep: boolean; time: number; x: number; z: number }>();\n")

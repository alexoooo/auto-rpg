import io, sys
rise, thrust = sys.argv[1], sys.argv[2]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
reps=[("  return { a: [along * dx, along * r.y, along * dz], unloaded: rate > 0 && (length >= rest || force <= 0) };",
       "  // It takes off once the body rises at a run's flight's rate (`RUN_SPRING.rise`): a bounce no higher than the run's.\n"
       "  return { a: [along * dx, along * r.y, along * dz], unloaded: rate > 0 && (length >= rest || force <= 0 || u.y >= RUN_SPRING.rise) };"),
      ("damping: 0.1, thrust: 0.04, margin: 0 };", "damping: 0.1, thrust: " + thrust + ", margin: 0, rise: " + rise + " };")]
for a,b in reps:
    assert s.count(a)==1, a
    s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

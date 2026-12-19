import io, sys
g = sys.argv[1] if len(sys.argv) > 1 else "0.2"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("""  const { centre: c, velocity: v } = state.reading;
  task.linear.set(gain.error * (c.x - v.x * FLIGHT_SECONDS - sole.x) + gain.rate * (v.x - task.linear.x),
    gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y) - gain.rate * task.linear.y,
    gain.error * (c.z - v.z * FLIGHT_SECONDS - sole.z) + gain.rate * (v.z - task.linear.z));""",
"""  const { centre: c, velocity: v } = state.reading;
  const sp = Math.hypot(v.x, v.z) || 1;
  const q = Quaternion.Inverse(body.pelvis.rest);
  const up = new Vector3(0, 1, 0).applyRotationQuaternionToRef(body.pelvis.pose.rotation.multiply(q), new Vector3());
  const lean = Math.atan2((up.x * v.x + up.z * v.z) / sp, up.y);
  const lag = Math.max(0, FLIGHT_SECONDS + %s * lean);
  task.linear.set(gain.error * (c.x - v.x * lag - sole.x) + gain.rate * (v.x - task.linear.x),
    gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y) - gain.rate * task.linear.y,
    gain.error * (c.z - v.z * lag - sole.z) + gain.rate * (v.z - task.linear.z));""" % g),
])

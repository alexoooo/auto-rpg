import io,sys
seconds, length, damping, thrust = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""  const ax = fx + pendulum * (place.x - qx);
  const az = fz + pendulum * (place.z - qz);""","""  const walkX = fx + pendulum * (place.x - qx);
  const walkZ = fz + pendulum * (place.z - qz);""")
rep("""  if (leaving && underway.phase === "swing" && (r.y >= high && (vy >= launch || peaked) || reached)) underway.launched = true;
  const ay = gain.error * (high - r.y) - gain.rate * (u.y - launch);""","""  // A flying step's stance is a spring-mass runner's (`springOf`), and takes off as its spring unloads, or at the reach.
  const sprung = flying && underway.phase === "swing" && !underway.flown && bearing !== null
    ? springOf(r, u, bearing, plan as unknown as { rest?: number }) : null;
  if (underway.phase === "swing" && (sprung ? sprung.unloaded || reached : leaving && (r.y >= high && (vy >= launch || peaked) || reached))) {
    underway.launched = true;
  }
  const ax = sprung ? fx + sprung.a[0] : walkX;
  const ay = sprung ? sprung.a[1] - gravityOf(s) : gain.error * (high - r.y) - gain.rate * (u.y - launch);
  const az = sprung ? fz + sprung.a[2] : walkZ;""")
rep("""/**
 * The least time, s, a pivot is chosen for""","""/**
 * A flying stance's spring (`springOf`): the half period it bounces in, s, its rest length over the line's as it lands, and its
 * damping ratio.
 */
const RUN_SPRING = { seconds: %s, length: %s, damping: %s, thrust: %s };

/**
 * A spring-mass runner's stance (Blickhan 1989, "The spring-mass model for running and hopping"): the plan at `r` moving
 * at `u`, its y over the soles, pushed from the bearing sole's middle along the line to it by a spring of rest length
 * its rest length (the line's as it lands, `RUN_SPRING.length` of it) bouncing in `RUN_SPRING.seconds`, damped, and never pulling: its acceleration but gravity, m/s^2, and whether it
 * has unloaded, lengthening back to its rest or asking nothing.
 */
function springOf(r: Vector3, u: Vector3, sole: FootState, held: { rest?: number }): { a: [number, number, number]; unloaded: boolean } {
  const dx = r.x - sole.middle.x;
  const dz = r.z - sole.middle.z;
  const length = Math.hypot(dx, r.y, dz);
  const rate = (dx * u.x + r.y * u.y + dz * u.z) / length;
  // Lengthening, its rest is longer by its thrust: the work it adds to the bounce.
  const rest = (held.rest ??= length * RUN_SPRING.length) * (rate > 0 ? 1 + RUN_SPRING.thrust : 1);
  const w = Math.PI / RUN_SPRING.seconds;
  const force = w * w * (rest - length) - 2 * RUN_SPRING.damping * w * rate;
  const along = Math.max(force, 0) / length;
  return { a: [along * dx, along * r.y, along * dz], unloaded: rate > 0 && (length >= rest || force <= 0) };
}

/**
 * The least time, s, a pivot is chosen for""" % (seconds, length, damping, thrust))
io.open(p,'w',encoding='utf8',newline='').write(s)

p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""    plan.velocity.copyFrom(vel);
    plan.on = true;"""
assert s.count(a)==1
s=s.replace(a, a+"\n    (plan as unknown as { rest?: number }).rest = undefined;")
io.open(p,'w',encoding='utf8',newline='').write(s)

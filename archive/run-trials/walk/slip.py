import io, sys
stance, frm, to = sys.argv[1], sys.argv[2], sys.argv[3]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  const [fx, fz] = planAcross(s, goal, balance, underway, pendulum);\n"
assert s.count(a)==1, "carry anchor"
s=s.replace(a, a+"  (plan as unknown as { l0?: number }).l0 = RUN_SPRING.length * goal.height;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  memory.drop = drop;\n"
assert s.count(a)==1, "swing anchor"
b=f"""  // A flying swing, once forward, holds its sole at the spring's rest length from the centre along the angle that lands
  // it at the neutral point (v Ts / 2 ahead), moving with the body: the stance begins when the ground meets it.
  if ("flies" in swing && swing.flies !== undefined) {{
    const st = (body as unknown as {{ state: {{ reading: {{ centre: Vector3; velocity: Vector3 }}; plan: {{ l0?: number }} }} }}).state;
    const c = st.reading.centre;
    const cv = st.reading.velocity;
    const l0 = st.plan.l0 ?? 1;
    const hx = Math.sin(heading);
    const hz = Math.cos(heading);
    const rx = hz;
    const rz = -hx;
    const ahead = Math.min(Math.max((cv.x * hx + cv.z * hz) * {stance} / 2, 0), 0.5 * l0);
    const lat = (path.x - c.x) * rx + (path.z - c.z) * rz;
    const below = Math.sqrt(Math.max(l0 * l0 - ahead * ahead - lat * lat, 0));
    const k = Math.min(Math.max((tau - {frm}) / ({to} - {frm}), 0), 1);
    const beta = k * k * (3 - 2 * k);
    path.set(path.x + beta * (c.x + ahead * hx + lat * rx - path.x), path.y + beta * (c.y - below - LATE_DESCENT * late - path.y),
      path.z + beta * (c.z + ahead * hz + lat * rz - path.z));
    along.set(along.x + beta * (cv.x - along.x), along.y + beta * (cv.y - along.y), along.z + beta * (cv.z - along.z));
    accel.scaleInPlace(1 - beta);
  }}
""" + a
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

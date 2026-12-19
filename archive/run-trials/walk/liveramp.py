import io, sys
R = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', """  paceToward(s, ownWalk, goal?.heading ?? 0, (goal?.height ?? 0) - s.rise, goal?.halt ? Infinity : dt);
""", """  paceToward(s, ownWalk, goal?.heading ?? 0, (goal?.height ?? 0) - s.rise, goal?.halt ? Infinity : dt);
  {
    const st = s.state.step as any;
    const tx = goal?.walk ? goal.walk[0] : 0;
    const tz = goal?.walk ? goal.walk[1] : 0;
    const r = (st.live ??= [tx, tz]) as [number, number];
    const dx = tx - r[0];
    const dz = tz - r[1];
    const d = Math.hypot(dx, dz);
    const most = """ + R + """ * dt;
    if (Math.hypot(tx, tz) >= Math.hypot(r[0], r[1]) || d <= most) { r[0] = tx; r[1] = tz; }
    else { r[0] += dx * most / d; r[1] += dz * most / d; }
  }
""")
edit('src/control/balance/swing.ts', "    const ask = state.step.striding;\n",
     "    const st = state.step.striding;\n    const live = (state.step as any).live as [number, number] | undefined;\n"
     "    const ask = st && live && live[0] * st[0] + live[1] * st[1] < st[0] * st[0] + st[1] * st[1] ? [live[0], live[1]] as [number, number] : st;\n")

import io
p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  aimRoot(s, heading, carried.planned, carried.height, e, carried.lean);\n"
assert s.count(a)==1
s=s.replace(a, a+"""  {
    const sp = s.work.aim.spin;
    const hr = Math.cos(heading);
    const hz = -Math.sin(heading);
    const w = s.pelvis.body.angularVelocityToRef(new Vector3());
    const up = new Vector3(0, 1, 0).applyRotationQuaternionToRef(turnOfToRef(s.pelvis, new Quaternion()), new Vector3());
    const pitch = Math.atan2(up.x * Math.sin(heading) + up.z * Math.cos(heading), up.y);
    (s.state.plan as unknown as { aimc?: unknown }).aimc =
      `${(carried.lean * PELVIS_LEAN).toFixed(3)},${pitch.toFixed(3)},${(sp.x * hr + sp.z * hz).toFixed(2)},${(w.x * hr + w.z * hz).toFixed(2)}`;
  }
""")
io.open(p,'w',encoding='utf8',newline='').write(s)

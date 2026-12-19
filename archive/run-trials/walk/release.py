import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="""    torques(b, muscles, bearing);
    let clipped = false;
    for (let i = 0; i < n; i++) {
      if ((work.fixed[i] && !b.inLimb[i]) || !Number.isNaN(pinned[i]!) || b.stopped[i]) continue;"""
assert s.count(a)==1
s=s.replace(a,"""    torques(b, muscles, bearing);
    let clipped = false;
    // A pin is a bound: one the solution pulls away from (its torque short of the strength held) is let go.
    for (let i = 0; i < n; i++) {
      const held = pinned[i]!;
      if (Number.isNaN(held) || (held > 0 ? b.torque[i]! >= held : b.torque[i]! <= held)) continue;
      pinned[i] = NaN;
      known[6 + i] = b.inLimb[i] || work.fixed[i] ? NaN : work.accel[i]!;
      clipped = true;
    }
    for (let i = 0; i < n; i++) {
      if ((work.fixed[i] && !b.inLimb[i]) || !Number.isNaN(pinned[i]!) || b.stopped[i]) continue;""")
a="  for (let pass = 0; pass < PASSES; pass++) {\n    let rows = base;\n    if (ask.pitch.on)"
assert s.count(a)==1
s=s.replace(a,"  for (let pass = 0; pass < 2 * PASSES; pass++) {\n    let rows = base;\n    if (ask.pitch.on)")
io.open(p,'w',encoding='utf8',newline='').write(s)

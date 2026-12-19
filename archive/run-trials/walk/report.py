import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/balance.ts', [("      pitch.on = running && speed > 0.1;\n",
  "      pitch.on = running && speed > 0.1;\n      (s.ask as unknown as { within?: boolean }).within = running;\n")])
edit('src/control/solve.ts', [("  // The commands: every freedom but a pushed one.\n",
"""  // Asked so (a flying step's stance), what a bearing limb's freedoms past their strength cannot hold of its patch's force is
  // reported short: the least change of the force whose torque at each such freedom is its excess (Kaczmarz, one sweep).
  if ((ask as unknown as { within?: boolean }).within) for (const limb of bearing) {
    const at = patchPlace(limb.work.patch!);
    let fx = 0, fy = 0, fz = 0;
    for (const i of limb.memory.channels) {
      const t = b.torque[i]!;
      const strength = muscles.strength(i, t >= 0 ? 1 : -1);
      if (Math.abs(t) <= strength) continue;
      const e = t - Math.sign(t) * strength;
      const m = muscles.dynamics.axis(i), p = muscles.dynamics.pivot(i);
      const d0 = at.x - p[0], d1 = at.y - p[1], d2 = at.z - p[2];
      const s0 = m[1] * d2 - m[2] * d1, s1 = m[2] * d0 - m[0] * d2, s2 = m[0] * d1 - m[1] * d0;
      const ss = s0 * s0 + s1 * s1 + s2 * s2;
      if (ss < 1e-9) continue;
      const r = (e - (s0 * fx + s1 * fy + s2 * fz)) / ss;
      fx += r * s0; fy += r * s1; fz += r * s2;
    }
    ask.shortfall.force.addInPlaceFromFloats(-fx, -fy, -fz);
  }
  // The commands: every freedom but a pushed one.
""")])

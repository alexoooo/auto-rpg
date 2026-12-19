import io,sys
tau=sys.argv[1]
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  path.y -= LATE_DESCENT * late;
"""
b="""  // A step begun in the air (`Timed.aloft`) goes on from where its foot is and how it moves: the path's offset from the foot
  // as the step begins taken up critically damped (`BLEND_SECONDS`), so the leg is asked no jump in place or speed.
  if ("aloft" in swing && swing.aloft !== undefined) {
    const held = underway as unknown as { blend?: { p: Vector3; v: Vector3 } };
    if (!held.blend) {
      motionAtToRef(foot.segment, sole, BLEND_V, BLEND_W);
      held.blend = { p: sole.subtract(path), v: BLEND_V.subtract(along) };
    }
    const k = BLEND_SECONDS, t = underway.time, e = Math.exp(-t / k);
    for (const c of ["x", "z"] as const) {
      const p0 = held.blend.p[c], v0 = held.blend.v[c], a0 = v0 + p0 / k;
      path[c] += (p0 + a0 * t) * e;
      along[c] += (a0 - (p0 + a0 * t) / k) * e;
      accel[c] += (-2 * a0 / k + (p0 + a0 * t) / (k * k)) * e;
    }
  }
  path.y -= LATE_DESCENT * late;
"""
assert s.count(a)==1; s=s.replace(a,b)
a="/**\n * A flying step's trailing foot in flight"
s=s.replace(a, "/** How fast an aloft step's path takes up its offset from the foot, s (`swingFoot`); and scratch. */\nconst BLEND_SECONDS = %s;\nconst BLEND_V = new Vector3();\nconst BLEND_W = new Vector3();\n\n" % tau + a)
io.open(p,'w',encoding='utf8',newline='').write(s)

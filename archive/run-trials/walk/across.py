import io,sys
k=sys.argv[1]; half=sys.argv[2]
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="""  let tx = lx + a * ux + sign * W / 2 * rx;
  let tz = lz + a * uz + sign * W / 2 * rz;"""
assert s.count(a)==1
s=s.replace(a,"""  const vr = vx * uz - vz * ux;
  const ar = Math.min(Math.max(vr * %s * RAIBERT.stance / 2 + %s * vr, -0.3), 0.3);
  let tx = lx + a * ux + ar * uz + sign * W / 2 * rx;
  let tz = lz + a * uz - ar * ux + sign * W / 2 * rz;""" % (half,k))
io.open(p,'w',encoding='utf8',newline='').write(s)

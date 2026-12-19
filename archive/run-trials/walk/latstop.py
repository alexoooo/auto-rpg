import io, sys
mode = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
term = "Math.max(sign * (vx * rx + vz * rz), 0) * sign" if mode == 'out' else "(vx * rx + vz * rz)"
edit('src/control/balance/step.ts', """  let tx = lx + a * ux + sign * W / 2 * rx;
  let tz = lz + a * uz + sign * W / 2 * rz;
""", """  const across = goes < v ? """ + term + """ * RAIBERT.stance / 2 : 0;
  let tx = lx + a * ux + (sign * W / 2 + across) * rx;
  let tz = lz + a * uz + (sign * W / 2 + across) * rz;
""")

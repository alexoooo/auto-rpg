import io, sys
past = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', """  let tx = lx + a * ux + sign * W / 2 * rx;
  let tz = lz + a * uz + sign * W / 2 * rz;
""", """  const across = Math.max(sign * (vx * rx + vz * rz) - """ + past + """, 0) * sign * RAIBERT.stance / 2;
  let tx = lx + a * ux + (sign * W / 2 + across) * rx;
  let tz = lz + a * uz + (sign * W / 2 + across) * rz;
""")

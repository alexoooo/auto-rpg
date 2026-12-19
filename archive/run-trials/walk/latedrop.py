import io, sys
k = sys.argv[1]
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  path.y += drop - dropLift + eased * descent;
  along.y += (drop - memory.drop) / dt + ds * descent;
  accel.y += dds * descent;"""
b=f"""  const kk = {k};
  const share = eased ** kk;
  const dshare = kk * eased ** (kk - 1);
  const ddshare = kk * (kk - 1) * eased ** Math.max(kk - 2, 0);
  path.y += drop - dropLift + share * descent;
  along.y += (drop - memory.drop) / dt + dshare * ds * descent;
  accel.y += (ddshare * ds * ds + dshare * dds) * descent;"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

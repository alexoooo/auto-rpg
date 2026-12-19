import io
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const T = under?.seconds ?? Math.min(most, leaves + FLIGHT_SECONDS);"""
b="""  // A spring-mass stance (`RAIBERT`) bears for its own time, however soon the pendulum would pass the leg's reach.
  const T = under?.seconds ?? Math.min(most, Math.max(leaves, RAIBERT.stance) + FLIGHT_SECONDS);"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

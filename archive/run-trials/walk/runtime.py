import io
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const T = under?.seconds ?? Math.min(most, leaves + FLIGHT_SECONDS);"""
b="""  // Planned, a spring-mass stance (`RAIBERT`) bears for its own time and then flies, however short the walk's swing at the pace.
  const T = under?.seconds ?? Math.max(leaves, RAIBERT.stance) + FLIGHT_SECONDS;"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

import io,sys
lean=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const lean = atan2(pushOf(s, goal, balance)[2], g);"""
assert s.count(a)==1
s=s.replace(a, """  const under = underway.phase === "swing" ? underway.swing : null;
  const springs = under !== null && "launch" in under && under.launch !== undefined && !(underway.phase === "swing" && underway.flown);
  const lean = springs ? %s : atan2(pushOf(s, goal, balance)[2], g);""" % lean)
io.open(p,'w',encoding='utf8',newline='').write(s)

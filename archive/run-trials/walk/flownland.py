import io
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  const met = underway.lifted && underway.time + dt >= LANDS_FROM * swing.seconds && down;"
b="  const met = underway.lifted && (underway.time + dt >= LANDS_FROM * swing.seconds || underway.flown) && down;"
assert s.count(a)==1; s=s.replace(a,b)
a="  return met && swing.early === true || tau >= 1 && underway.met || late >= LATE_MOST * swing.seconds;"
b="  return met && (swing.early === true || underway.flown) || tau >= 1 && underway.met || late >= LATE_MOST * swing.seconds;"
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

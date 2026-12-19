import io,sys
fl=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="(sprung ? sprung.unloaded && u.y > 0 :"
b="(sprung ? sprung.unloaded && u.y > 0 && underway.time >= underway.swing.seconds - %s :" % fl
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

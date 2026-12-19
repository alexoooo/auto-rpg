import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="    const at = openRow(b, rows++, y[r]! * k, WEIGHT.foot);"
assert s.count(a)==1
s=s.replace(a,"    const at = openRow(b, rows++, y[r]! * k, bearsNow(limb) || !HELD_ON ? WEIGHT.foot : 30);")
io.open(p,'w',encoding='utf8',newline='').write(s)

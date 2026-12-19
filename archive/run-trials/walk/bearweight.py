import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="const WEIGHT = { foot: 1e-4, ahead: 1e-2,"
assert s.count(a)==1
s=s.replace(a,"const WEIGHT = { foot: 1e-4, bearing: 1, ahead: 1e-2,")
a="    const at = openRow(b, rows++, y[r]! * k, WEIGHT.foot);"
assert s.count(a)==1
s=s.replace(a,"    const at = openRow(b, rows++, y[r]! * k, task.bearing ? WEIGHT.bearing : WEIGHT.foot);")
io.open(p,'w',encoding='utf8',newline='').write(s)

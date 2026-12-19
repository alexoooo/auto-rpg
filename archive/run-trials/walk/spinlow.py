import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="    for (let r = 0; r < 6; r++) b.w[r] = rootToWrench ? (r < 3 && bearing.length ? ask.turn || WEIGHT.spin : 0) : WEIGHT.aim;\n"
assert s.count(a)==1
s=s.replace(a,"    for (let r = 0; r < 6; r++) b.w[r] = rootToWrench ? (r < 3 && bearing.length ? ask.turn || WEIGHT.spin : 0) : r < 3 && bearing.length ? 1e-2 : WEIGHT.aim;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

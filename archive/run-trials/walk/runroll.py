import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="    if (going && walks && past === end && !rolled && floor > high && phase === \"swing\") foot.memory.rolled = end;\n"
assert s.count(a)==1
b="    if (going && (walks && floor > high || runs) && past === end && !rolled && phase === \"swing\") foot.memory.rolled = end;\n"
s=s.replace(a,b)
a="  const shifts = phase === \"shift\" && !swing?.transfer;\n"
assert s.count(a)==1
s=s.replace(a, a+"  const runs = phase === \"swing\" && swing !== undefined && \"flies\" in swing && swing.flies !== undefined && !underway.flown;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

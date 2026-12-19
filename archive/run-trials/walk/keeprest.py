import io
p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="    plan.on = true;\n    plan.rest = null;\n"
assert s.count(a)==1
s=s.replace(a,"    plan.on = true;\n    if (!state.step.running) plan.rest = null;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

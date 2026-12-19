import io
p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="RIGHT.set(cos(heading), 0, -sin(heading)), -lean, LEANED)"
assert s.count(a)==1
s=s.replace(a,"RIGHT.set(cos(heading), 0, -sin(heading)), lean, LEANED)")
io.open(p,'w',encoding='utf8',newline='').write(s)

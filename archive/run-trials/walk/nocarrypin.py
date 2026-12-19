import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="      if ((work.fixed[i] && !b.inLimb[i]) || !Number.isNaN(pinned[i]!) || b.stopped[i]) continue;"
assert s.count(a)==1
s=s.replace(a,"      if ((work.fixed[i] && !b.inLimb[i]) || !Number.isNaN(pinned[i]!) || b.stopped[i] || b.carries[i]) continue;")
io.open(p,'w',encoding='utf8',newline='').write(s)

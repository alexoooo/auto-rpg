import io, sys
rise = sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="unloaded: rate > 0 && (length >= rest || force <= 0) };"
b=f"unloaded: rate > 0 && (length >= rest || force <= 0 || u.y >= {rise}) }};"
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const ay = sprung ? sprung.a[1] - gravityOf(s) : gain.error * (high - r.y) - gain.rate * (u.y - launch);"""
b="""  // A spring unloaded with no take-off, the body coming down, holds the walk's height.
  const spent = sprung !== null && sprung.unloaded && !underway.launched;
  const ay = sprung && !spent ? sprung.a[1] - gravityOf(s) : gain.error * (high - r.y) - gain.rate * (u.y - launch);"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

import io, sys
rise, sec = sys.argv[1], sys.argv[2]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  const ay = sprung ? sprung.a[1] - gravityOf(s) :"
b=f"""  // A spent spring under a body still coming down catches it: the stance turns it up within `catch` s, and then takes off.
  const caught = sprung !== null && sprung.unloaded && u.y <= 0;
  const ay = caught ? Math.min(({rise} - u.y) / {sec}, 1.5 * gravityOf(s)) : sprung ? sprung.a[1] - gravityOf(s) :"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

import io, sys
speed, most = sys.argv[1], sys.argv[2]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  return { a: [along * dx, along * r.y, along * dz], unloaded: rate > 0 && (length >= rest || force <= 0) };"
b="  return { a: [along * dx, along * r.y, along * dz], unloaded: rate > 0 && (length >= rest || force <= 0), rate };"
assert s.count(a)==1; s=s.replace(a,b)
a="{ a: [number, number, number]; unloaded: boolean } {"
assert s.count(a)==1; s=s.replace(a,"{ a: [number, number, number]; unloaded: boolean; rate: number } {")
a="  const ay = sprung ? sprung.a[1] - gravityOf(s) :"
b=f"""  const rising = sprung !== null && sprung.rate > 0;
  const toTake = rising ? Math.min(({speed} ** 2 - u.y * Math.abs(u.y)) / (2 * Math.max(goal.height - r.y, 0.02)), {most} * gravityOf(s)) : -Infinity;
  const ay = sprung ? Math.max(sprung.a[1] - gravityOf(s), toTake) :"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

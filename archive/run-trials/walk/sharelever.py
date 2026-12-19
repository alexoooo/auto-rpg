import io
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  return prepareGroundWrench(wrench, patches, at, GROUND_FRICTION, lever, shares, missed, parts, undefined, yaw);"
assert s.count(a)==1
s=s.replace(a,"  return prepareGroundWrench(wrench, patches, at, GROUND_FRICTION, lever * 100, shares, missed, parts, undefined, yaw);")
io.open(p,'w',encoding='utf8',newline='').write(s)

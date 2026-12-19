import io,sys
h=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""  const along = Math.max(force, 0) / length;
  return { a: [along * dx, along * r.y, along * dz], unloaded:""","""  // Its force aimed at a point `RUN_SPRING.pivot` above the centre (Maus et al. 2010, the virtual pivot point): a body ahead
  // of its sole is turned back, one behind it on, which keeps it upright through the stance.
  const up = r.y + RUN_SPRING.pivot;
  const along = Math.max(force, 0) / Math.hypot(dx, up, dz);
  return { a: [along * dx, along * up, along * dz], unloaded:""")
rep("thrust: 0.02 };","thrust: 0.02, pivot: %s };" % h)
io.open(p,'w',encoding='utf8',newline='').write(s)

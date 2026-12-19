import io,sys
k=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""  const ax = sprung ? fx + sprung.a[0] + back * Math.sin(goal.heading) : walkX;""","""  // And past its sole, it pushes on along the heading by `RUN_SPRING.late`: a runner's push-off, where the spring's has faded.
  const past_ = sprung ? (r.x - bearing!.middle.x) * Math.sin(goal.heading) + (r.z - bearing!.middle.z) * Math.cos(goal.heading) : 0;
  const on = back + (past_ > 0 ? RUN_SPRING.late : 0);
  const ax = sprung ? fx + sprung.a[0] + on * Math.sin(goal.heading) : walkX;""")
rep("""  const az = sprung ? fz + sprung.a[2] + back * Math.cos(goal.heading) : walkZ;""","""  const az = sprung ? fz + sprung.a[2] + on * Math.cos(goal.heading) : walkZ;""")
rep("margin: 0.02 };","margin: 0.02, late: %s };" % k)
io.open(p,'w',encoding='utf8',newline='').write(s)

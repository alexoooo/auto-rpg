import io,sys
q=sys.argv[1]
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""  const force = w * w * (rest - length) - 2 * RUN_SPRING.damping * w * rate;""","""  // Lengthening short of its rest, it pushes on by `RUN_SPRING.push` of gravity: the work a run adds to its bounce within the leg's
  // own length.
  const thrust = rate > 0 && length < rest ? RUN_SPRING.push * 9.81 : 0;
  const force = w * w * (rest - length) - 2 * RUN_SPRING.damping * w * rate + thrust;""")
rep("margin: 0.02 };","margin: 0.02, push: %s };" % q)
io.open(p,'w',encoding='utf8',newline='').write(s)

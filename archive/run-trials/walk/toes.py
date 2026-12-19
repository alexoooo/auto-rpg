import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""  const dx = r.x - sole.middle.x;
  const dz = r.z - sole.middle.z;""","""  // From where the sole bears: its middle, or its front edge's once it has rolled onto it (`rollFeet`).
  const at = sole.memory.rolled ? sole.ends.front.middle : sole.middle;
  const dx = r.x - at.x;
  const dz = r.z - at.z;""")
io.open(p,'w',encoding='utf8',newline='').write(s)

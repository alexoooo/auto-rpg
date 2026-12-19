import io,sys
k=sys.argv[1]
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
def rep(a,b):
    global s
    assert s.count(a)==1, a; s=s.replace(a,b)
rep("""  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - RAIBERT.gain * (goes - v), -0.5 * r), r) + 0 * stance;""",
    """  const a = Math.min(Math.max(v * RAIBERT.stance / 2 + RAIBERT.gain * Math.max(v - goes, 0), -0.5 * r), r) + 0 * stance;""")
rep("const RAIBERT = { stance: 0.22, gain: 0 };","const RAIBERT = { stance: 0.22, gain: %s };" % k)
io.open(p,'w',encoding='utf8',newline='').write(s)

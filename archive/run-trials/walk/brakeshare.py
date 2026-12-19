import io, sys
K = sys.argv[1]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', "  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - raibertGain(goes, v) * (goes - v), -0.5 * r), r);",
     "  const a = Math.min(Math.max(v * RAIBERT.stance / 2 + Math.min(-raibertGain(goes, v) * (goes - v), " + K + " * v), -0.5 * r), r);")
edit('src/control/balance/swing.ts', "    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - raibertGain(goes, speed) * (goes - speed), 0), 0.5 * reach)",
     "    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 + Math.min(-raibertGain(goes, speed) * (goes - speed), " + K + " * speed), 0), 0.5 * reach)")

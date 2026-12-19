import io, sys
k = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', [
("  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - RAIBERT.gain * (goes - v), -0.5 * r), r);",
 "  const a = Math.min(Math.max(v * RAIBERT.stance / 2 - (goes < v ? KK : RAIBERT.gain) * (goes - v), -0.5 * r), r);".replace("KK", k))])
edit('src/control/balance/swing.ts', [
("    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);",
 "    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - (goes < speed ? KK : RAIBERT.gain) * (goes - speed), 0), 0.5 * reach);".replace("KK", k))])

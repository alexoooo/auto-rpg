import io, sys
share = sys.argv[1]
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/balance.ts', [
("""      underway.flown = underway.lifted && underway.bore && (underway.launched || !bearing);""",
 """      const wasFlown = underway.flown;
      underway.flown = underway.lifted && underway.bore && (underway.launched || !bearing);
      if (underway.flown && !wasFlown) (underway as unknown as { stood?: number }).stood = underway.time;"""),
])
edit('src/control/balance/swing.ts', [
("""    const ahead = Math.min(Math.max(speed * RUN_SPRING.seconds / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);""",
 """    const stood = SHARE * ((underway as unknown as { stood?: number }).stood ?? RUN_SPRING.seconds / SHARE);
    const ahead = Math.min(Math.max(speed * stood / 2 - RAIBERT.gain * (goes - speed), 0), 0.5 * reach);""".replace("SHARE", share)),
])

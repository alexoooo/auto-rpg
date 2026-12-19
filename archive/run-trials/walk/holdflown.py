import io, sys
mode = sys.argv[1] if len(sys.argv) > 1 else "gate"
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
new = "underway.flown ? 1 : 0" if mode == "jump" else "underway.flown ? Math.min(Math.max((tau - RUN_HOLD.from) / (RUN_HOLD.to - RUN_HOLD.from), 0), 1) : 0"
edit('src/control/balance/swing.ts', [
("    const k = Math.min(Math.max((tau - RUN_HOLD.from) / (RUN_HOLD.to - RUN_HOLD.from), 0), 1);", "    const k = %s;" % new)])

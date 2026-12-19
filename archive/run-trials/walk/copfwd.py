import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/carry.ts', [
("""    plan.push.at.copyFrom(bearing!.middle);""",
"""    // The pressure walks from the sole's middle to its front edge as the centre passes over it.
    const m = bearing!.middle;
    const f = bearing!.ends.front.middle;
    const fx = f.x - m.x;
    const fz = f.z - m.z;
    const ahead = ((s.state.reading.centre.x - m.x) * fx + (s.state.reading.centre.z - m.z) * fz) / (fx * fx + fz * fz);
    const share = Math.min(Math.max(ahead, 0), 1);
    plan.push.at.set(m.x + fx * share, m.y, m.z + fz * share);"""),
])

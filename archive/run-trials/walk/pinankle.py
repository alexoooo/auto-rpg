import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/solve.ts', [
("""      if ((work.fixed[i] && !inLimb[i]) || !Number.isNaN(pinned[i]!) || b.carries[i] || b.stopped[i]) continue;""",
"""      const ankle = ask.within && /^ankle/.test(muscles.channels[i]!.name);
      if ((work.fixed[i] && !inLimb[i]) || !Number.isNaN(pinned[i]!) || (b.carries[i] && !ankle) || b.stopped[i]) continue;"""),
])

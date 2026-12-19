import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/step.ts', [
("      const top = wx === 0 && wz === 0 ? Infinity : fastestPace(feet, wx, wz, heading, stepTuning, hips, bend);",
 "      const top = wx === 0 && wz === 0 ? Infinity : fastestPace(feet, wx, wz, heading, stepTuning, hip - stepTuning.crouch, bend);"),
])

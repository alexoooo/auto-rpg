import io
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  const at = (seconds: number): Planned<WalkSwing> => walkStep({ ...ask, tuning: { ...ask.tuning, transfer: 0, effort: 1, seconds } });"
assert s.count(a)==1
s=s.replace(a,"""  const at = (seconds: number): Planned<WalkSwing> => {
    const tuning = { ...ask.tuning, effort: 1, seconds };
    return tuning.transfer && ask.last ? transferStep({ ...ask, tuning }) : walkStep({ ...ask, tuning: { ...tuning, transfer: 0 } });
  };""")
io.open(p,'w',encoding='utf8',newline='').write(s)

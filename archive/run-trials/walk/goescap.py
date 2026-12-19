# A flying step slowing asks at most D m/s^2 of the walk's ramp (runGoes), however far its speed is past the pace asked.
import io, os
D=os.environ['D']; p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  const ramp = tuning.push === undefined ? tuning.accel : tuning.push * Math.abs(p - v);"
b="  const ramp = tuning.push === undefined ? tuning.accel : p < v ? Math.min(tuning.push * (v - p), %s) : tuning.push * (p - v);" % D
assert s.count(a)==1; io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,b))

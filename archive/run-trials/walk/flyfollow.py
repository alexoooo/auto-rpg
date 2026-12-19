# A stride that flies ramps its walk's pace toward the one asked at its own acceleration (StepTuning.accel), not held to the
# walk's follow: a stop's ramp, after the stride hands the body back, at accel where at follow.
import io
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  if (s.tuning.ahead) {\n"
assert s.count(a)==1
s=s.replace(a,"  if (s.tuning.ahead && s.work.stepTuning.flies !== true) {\n")
io.open(p,'w',encoding='utf8',newline='').write(s)

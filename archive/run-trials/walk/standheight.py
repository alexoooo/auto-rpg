# The walk after a flying stride's hand-back at the stand's height. MODE=none: no crouch while the pace is below the body's
# speed on a stride that pushes; MODE=pace: crouched for its pace, not the body's speed, on a stride that pushes.
import io, os
MODE=os.environ['MODE']
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="    const speed = Math.max(Math.min(p, fastest), Math.min(fastest, Math.sqrt(v.x * v.x + v.z * v.z)));\n    state.plan.crouch = state.step.running ? 0 : hip - walkHeight(s.feet, ux, uz, speed, heading, stepTuning, bend, low, hip);"
assert s.count(a)==1
if MODE=='none':
    b=a.replace("state.plan.crouch = state.step.running ? 0 :", "const slowingStride = stepTuning.push !== undefined && p < Math.sqrt(v.x * v.x + v.z * v.z) - 0.25;\n    state.plan.crouch = state.step.running || slowingStride ? 0 :")
else:
    b=a.replace("    const speed = Math.max(Math.min(p, fastest), Math.min(fastest, Math.sqrt(v.x * v.x + v.z * v.z)));",
                "    const speed = stepTuning.push !== undefined ? Math.min(p, fastest) : Math.max(Math.min(p, fastest), Math.min(fastest, Math.sqrt(v.x * v.x + v.z * v.z)));")
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

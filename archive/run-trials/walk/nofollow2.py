# A pushing stride's walk follows the body's speed past its top only toward a pace asked at least that fast.
import io
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="""    const v = state.reading.velocity;
    // A stride that pushes (`StepTuning.push`) goes past the walk's fastest by its push: its pace follows the body's own speed there.
    const fastest = Math.max(fastestPace(s.feet, ux, uz, heading, stepTuning, low, bend),
      stepTuning.push === undefined ? 0 : v.x * ux + v.z * uz);"""
b="""    const v = state.reading.velocity;
    // A stride that pushes (`StepTuning.push`) goes past the walk's fastest by its push: its pace follows the body's own speed
    // there toward a pace asked at least that fast. Slowing, it does not: the walk's pace held at the body's, no slower pace's
    // step was within reach, and the walk carried the body on at its speed.
    const along = v.x * ux + v.z * uz;
    const asked = walk ? walk[0] * ux + walk[1] * uz : 0;
    const fastest = Math.max(fastestPace(s.feet, ux, uz, heading, stepTuning, low, bend),
      stepTuning.push === undefined || asked < along ? 0 : along);"""
assert s.count(a)==1, "anchor"
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

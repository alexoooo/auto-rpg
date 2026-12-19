import io
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""      // A stride that pushes (`StepTuning.push`) runs (`StepState.running`), each step a flying one (`flyingStep`).
"""
b="""      // A stride that pushes (`StepTuning.push`) runs (`StepState.running`), each step a flying one (`flyingStep`), from when
      // both the body and the walk asked are past the walk's fastest pace until neither is: a stance that slows it does not
      // hand a run on to a walk.
"""
assert s.count(a)==1; s=s.replace(a,b)
a="""      step.running = stepTuning.push !== undefined && !fromStand && step.stride !== null && along > top
        && (step.running || wanted > top);"""
b="""      step.running = stepTuning.push !== undefined && !fromStand && step.stride !== null
        && (step.running ? along > top || wanted > top : along > top && wanted > top);"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

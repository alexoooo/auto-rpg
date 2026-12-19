import io
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""      step.running = stepTuning.push !== undefined && !fromStand && step.stride !== null && along > top
        && (step.running || wanted > top);"""
b="""      step.running = stepTuning.push !== undefined && !fromStand && step.stride !== null && along > top && wanted > top;"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

import io, sys
mode, x = sys.argv[1], sys.argv[2]
def edit(p, a, b):
    s=io.open(p,encoding='utf8',newline='').read()
    assert s.count(a)==1, (p,a[:60]); s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
if mode == 'walkon':
    edit('src/control/balance/step.ts', "    const going = pace[0] !== 0 || pace[1] !== 0;\n",
         "    const going = pace[0] !== 0 || pace[1] !== 0 || !!step.stride && hypot(reading.velocity.x, reading.velocity.z) > " + x + ";\n")
if mode == 'quick':
    edit('src/control/balance/step.ts', "    seconds: tuning.seconds,\n    lift: tuning.lift,\n    shift: true,",
         "    seconds: Math.min(tuning.seconds, " + x + "),\n    lift: tuning.lift,\n    shift: true,")
if mode == 'narrow':
    edit('src/control/balance/step.ts', "} else if (!halted && step.stride && across(feet, heading) < rest) {",
         "} else if (!halted && step.stride && across(feet, heading) < rest * " + x + ") {")

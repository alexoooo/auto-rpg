import io, sys
k = sys.argv[1] if len(sys.argv) > 1 else '0.00375'
p = 'src/control/balance/balance.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '  work.pose = goal?.pose ?? null;\n'
assert s.count(old) == 1
new = ('  if (goal?.walk && work.stepTuning.flies === true) {\n'
       '    goal = { ...goal, height: goal.height + ' + k + ' * Math.hypot(goal.walk[0], goal.walk[1]) };\n'
       '  }\n' + old)
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)

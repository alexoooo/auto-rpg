import io, sys
k = sys.argv[1] if len(sys.argv) > 1 else '0.00375'
p = 'src/control/balance/balance.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '  work.pose = goal?.pose ?? null;\n'
assert s.count(old) == 1
new = ('  if (goal && work.stepTuning.flies === true) {\n'
       '    const raise = ' + k + ' * Math.hypot(s.state.pace[0], s.state.pace[1]);\n'
       '    (s.state.plan as unknown as { raise: number }).raise = raise;\n'
       '    goal = { ...goal, height: goal.height + raise };\n'
       '  }\n' + old)
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)

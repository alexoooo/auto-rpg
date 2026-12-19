import io, sys
k = sys.argv[1]
p = 'src/control/balance/balance.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '  work.pose = goal?.pose ?? null;\n'
assert s.count(old) == 1
new = ('  if (goal && work.stepTuning.flies === true) {\n'
       '    const held = Math.hypot(s.state.pace[0], s.state.pace[1]);\n'
       '    const v = s.state.reading.velocity;\n'
       '    const along = held > 0 ? Math.max(0, (v.x * s.state.pace[0] + v.z * s.state.pace[1]) / held) : 0;\n'
       '    const raise = ' + k + ' * Math.min(held, along);\n'
       '    (s.state.plan as unknown as { raise: number }).raise = raise;\n'
       '    goal = { ...goal, height: goal.height + raise };\n'
       '  }\n' + old)
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)

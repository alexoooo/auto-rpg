import io
p = 'src/control/balance/carry.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '  plan.reach = RUN_SPRING.length * goal.height;\n'
assert s.count(old) == 1
s = s.replace(old, '  plan.reach = RUN_SPRING.length * (goal.height - ((plan as unknown as { raise?: number }).raise ?? 0));\n')
io.open(p, 'w', encoding='utf-8', newline='').write(s)

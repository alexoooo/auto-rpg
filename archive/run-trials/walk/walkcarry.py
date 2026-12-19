import io
p = 'src/skills/locomotion/run/index.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '  return actor ? learnedRun(body, motion, actor, run.settle, { steered }) : motion;\n'
assert s.count(old) == 1
s = s.replace(old, '  return actor && !walks ? learnedRun(body, motion, actor, run.settle, { steered }) : motion;\n')
io.open(p, 'w', encoding='utf-8', newline='').write(s)

import io
p = 'src/control/balance/step.ts'
s = io.open(p, encoding='utf-8', newline='').read()
old = '  return walk[0] * cos(heading) - walk[1] * sin(heading) < 0 ? "left" : "right";\n}\n'
new = ('  // Within `STRAIGHT` of its speed, the sideways part is the rounding of the pace\'s two parts, whose sign the heading sets.\n'
       '  const across = walk[0] * cos(heading) - walk[1] * sin(heading);\n'
       '  return across < -STRAIGHT * hypot(walk[0], walk[1]) ? "left" : "right";\n}\n\n'
       '/** The share of a walk\'s speed below which its part across the heading goes straight (`startingSide`). */\n'
       'const STRAIGHT = 1e-9;\n')
assert s.count(old) == 1
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8', newline='').write(s)

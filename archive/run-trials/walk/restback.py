import io, sys
K = sys.argv[1]
p = 'src/control/balance/carry.ts'
s = io.open(p, encoding='utf8', newline='').read()
a = "  plan.rest ??= Math.min(RUN_SPRING.length * height, length);"
assert s.count(a) == 1
s = s.replace(a, "  plan.rest ??= Math.min(RUN_SPRING.length * height, length) + " + K + " * Math.max(RUN_SPRING.length * height - length, 0);")
io.open(p, 'w', encoding='utf8', newline='').write(s)

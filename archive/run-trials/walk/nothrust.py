import io
def edit(p, a, b):
    s = io.open(p, encoding='utf8', newline='').read()
    assert s.count(a) == 1, (p, a[:70])
    s = s.replace(a, b)
    io.open(p, 'w', encoding='utf8', newline='').write(s)
edit('src/control/balance/carry.ts', "  const rest = plan.rest * (rate > 0 ? 1 + RUN_SPRING.thrust - RUN_BRAKE.thrust * over : 1);",
 "  const thrust = 1 + RUN_SPRING.thrust - RUN_BRAKE.thrust * over;\n  const rest = plan.rest * (rate > 0 ? (over > 0 ? Math.min(thrust, 1) : thrust) : 1);")

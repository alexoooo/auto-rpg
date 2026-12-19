# A flying swing also lands where its bearer has not taken off but the body comes down (vy < 0) past the spring's neutral point,
# its bearing sole further behind the centre than the landing's ahead: no flight comes, and the body sinks on a leg past its reach.
import io
def edit(p, reps):
    s=io.open(p,encoding='utf8',newline='').read()
    for a,b in reps:
        assert s.count(a)==1, (p,a)
        s=s.replace(a,b)
    io.open(p,'w',encoding='utf8',newline='').write(s)
edit('src/control/balance/swing.ts', [
("  if (flies && underway.flown) {\n    const { centre: c, velocity: cv } = state.reading;",
 "  const bearerNow = feet.find((other) => other !== foot)!;\n"
 "  const cNow = state.reading.centre;\n"
 "  const vNow = state.reading.velocity;\n"
 "  const behindNow = (cNow.x - bearerNow.middle.x) * sin(heading) + (cNow.z - bearerNow.middle.z) * cos(heading);\n"
 "  const sunk = flies && !underway.flown && vNow.y < 0\n"
 "    && behindNow > (vNow.x * sin(heading) + vNow.z * cos(heading)) * RUN_SPRING.seconds / 2;\n"
 "  if (flies && (underway.flown || sunk)) {\n    const { centre: c, velocity: cv } = state.reading;"),
("  return met && (swing.early === true || flies && underway.flown) ||", "  return met && (swing.early === true || flies && (underway.flown || sunk)) ||"),
])

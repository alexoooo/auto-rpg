import io
p='src/control/balance/carry.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  reading.planVelocity.copyFrom(u);\n  return [ax, ay, az];\n"
assert s.count(a)==1
b=("  reading.planVelocity.copyFrom(u);\n"
   "  { const mass = s.parts().mass; const g0 = gravityOf(s);\n"
   "    (plan as unknown as { push?: number[] | null }).push = sprung && bearing\n"
   "      ? [mass * ax, mass * (ay + g0), mass * az, bearing.middle.x, bearing.middle.y, bearing.middle.z] : null; }\n"
   "  return [ax, ay, az];\n")
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/balance.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="        pitch.moment = RUN_PITCH.sign * (wanted - carries) / RUN_PITCH.seconds;\n"
assert s.count(a)==1
b=("        const push = (s.state.plan as unknown as { push?: number[] | null }).push;\n"
   "        if (push) {\n"
   "          // The moment the plan's force makes at the bearing sole's middle about the centre, along the pitch's axis.\n"
   "          const dx = push[3]! - centre.x, dy = push[4]! - centre.y, dz = push[5]! - centre.z;\n"
   "          const mx = dy * push[2]! - dz * push[1]!, my = dz * push[0]! - dx * push[2]!, mz = dx * push[1]! - dy * push[0]!;\n"
   "          pitch.moment = mx * pitch.axis.x + my * pitch.axis.y + mz * pitch.axis.z;\n"
   "        } else pitch.moment = RUN_PITCH.sign * (wanted - carries) / RUN_PITCH.seconds;\n")
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

# The unflown landing only in a stride slowing: its pace asked below the body's speed along the heading.
import io
p='src/control/balance/swing.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  const sank = flies && !underway.flown && reading.velocity.y < 0\n"
assert s.count(a)==1
b=("  const striding = state.step.striding;\n"
   "  const slowing = (striding ? striding[0] * sin(heading) + striding[1] * cos(heading) : 0)\n"
   "    < reading.velocity.x * sin(heading) + reading.velocity.z * cos(heading);\n"
   "  const sank = flies && slowing && !underway.flown && reading.velocity.y < 0\n")
io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,b))

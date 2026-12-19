import io
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  task.linear.set(-gain.rate * task.linear.x,
    gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y) - gain.rate * task.linear.y,
    -gain.rate * task.linear.z);"""
b="""  // Its sole still down, it is held as it is until the body's rise takes it off the ground: drawn up from there, the leg
  // would pull the body down off its launch.
  const up = soleOnGround(body, foot) ? 0 : gain.error * (foot.memory.ground + foot.lengths[1]! - sole.y);
  task.linear.set(-gain.rate * task.linear.x, up - gain.rate * task.linear.y, -gain.rate * task.linear.z);"""
assert s.count(a)==1; s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)

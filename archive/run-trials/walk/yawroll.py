import io,sys
fast=sys.argv[1]
p='src/control/balance/carry.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="  turnToRef(pelvis.pose.rotation, target, s.tuning.seconds.turn, pelvis.body.angularVelocityToRef(pelvisSpin), s.work.dt, s.work.aim.spin);\n"
assert s.count(a)==1, 'turn line'
b="""  turnToRef(pelvis.pose.rotation, target, s.tuning.seconds.turn, pelvis.body.angularVelocityToRef(pelvisSpin), s.work.dt, s.work.aim.spin);
  if (s.state.step.running) {
    const slow = s.work.aim.spin.clone();
    turnToRef(pelvis.pose.rotation, target, %s, pelvisSpin, s.work.dt, s.work.aim.spin);
    const rx = cos(heading);
    const rz = -sin(heading);
    const d = (slow.x - s.work.aim.spin.x) * rx + (slow.z - s.work.aim.spin.z) * rz;
    s.work.aim.spin.x += d * rx;
    s.work.aim.spin.z += d * rz;
  }
""" % fast
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

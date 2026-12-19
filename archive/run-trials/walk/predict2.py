import io
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  const about = (t: number): [number, number, number, number] => {
    const ch = cosh(w * t);
    const sh = sinh(w * t);"""
b="""  // A spring-mass stance (`RAIBERT`) is pulled on by its spring as much again as by the pendulum (`advancePlan`).
  const wp = w * Math.SQRT2;
  const about = (t: number): [number, number, number, number] => {
    const ch = cosh(wp * t);
    const sh = sinh(wp * t);"""
assert s.count(a)==1; s=s.replace(a,b)
a="""    return [b.x + dx * ch + velocity.x / w * sh, b.z + dz * ch + velocity.z / w * sh, dx * w * sh + velocity.x * ch, dz * w * sh + velocity.z * ch];"""
b="""    return [b.x + dx * ch + velocity.x / wp * sh, b.z + dz * ch + velocity.z / wp * sh, dx * wp * sh + velocity.x * ch, dz * wp * sh + velocity.z * ch];"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

import io,sys
m=sys.argv[1]
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  path.y -= LATE_DESCENT * late;
"""
b="""  // A flying step's foot stays up until its way has come: its lift's bump over tau^m of its time, not tau.
  if ("flies" in swing && swing.flies !== undefined && tau < 1) {
    const m = %s;
    const q = tau ** m;
    const dq = m * tau ** (m - 1) / T;
    const ddq = m * (m - 1) * tau ** Math.max(m - 2, 0) / (T * T);
    const bump = (x: number): number => 16 * x * x * (1 - x) * (1 - x);
    const dbump = (x: number): number => 32 * x * (1 - x) * (1 - 2 * x);
    const ddbump = (x: number): number => 32 * (1 - 6 * x + 6 * x * x);
    path.y += swing.lift * (bump(q) - bump(tau));
    along.y += swing.lift * (dbump(q) * dq - dbump(tau) / T);
    accel.y += swing.lift * (ddbump(q) * dq * dq + dbump(q) * ddq - ddbump(tau) / (T * T));
  }
  path.y -= LATE_DESCENT * late;
""" % m
assert s.count(a)==1; s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)

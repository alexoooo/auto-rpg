import io,sys
k=sys.argv[1]
p='src/control/swing-path.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  readonly peak?: number;
}"""
b="""  readonly peak?: number;
  /** A flying step's skew of its way toward its start (`swingWayToRef`): its forward swing spent before it takes off. */
  readonly skew?: number;
}"""
assert s.count(a)==1; s=s.replace(a,b)
a="""    swingProgressToRef(Math.min(1, sinceLifted(swing, time) / T), out);
    return out.set(out.x, out.y / T, out.z / (T * T));"""
b="""    const s = Math.min(1, sinceLifted(swing, time) / T);
    const k = swing.skew ?? 1;
    // Minimum jerk over 1 - (1 - s)^k of its time: by its chain rule, its rates.
    const g = 1 - (1 - s) ** k;
    const dg = k * (1 - s) ** (k - 1);
    const ddg = -k * (k - 1) * (1 - s) ** Math.max(k - 2, 0);
    swingProgressToRef(g, out);
    return out.set(out.x, out.y * dg / T, (out.z * dg * dg + out.y * ddg) / (T * T));"""
assert s.count(a)==1; s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/balance/step.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""      seconds: swing,
      lift: liftAt(tuning, p),
      shift: false,
      flies: r,"""
b="""      seconds: swing,
      lift: liftAt(tuning, p),
      shift: false,
      skew: %s,
      flies: r,""" % k
assert s.count(a)==1; s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)

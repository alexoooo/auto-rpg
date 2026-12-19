import io, sys
# Probe: a bearing limb's point held, rows at zero acceleration weighed HELDW beside its soft task rows; its freedoms damped HELDD more.
W, D = sys.argv[1], sys.argv[2]
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("const DAMPING = 4e-8;\n", "const DAMPING = 4e-8;\nconst HELD_WEIGHT = %s;\nconst HELD_DAMPING = %s;\nconst HELD_DAMP = new Float64Array(1024);\nconst TASK6 = new Float64Array(6);\nconst TASK_KEPT = new Float64Array(6);\n" % (W, D))
ed("""  for (const limb of task.bearing ? [] : []) {}""" if False else """    for (let c = 0; c < s; c++) A[at + 6 + stem[c]!] = Sr[r * s + c]! * k;
  }
""", """    for (let c = 0; c < s; c++) A[at + 6 + stem[c]!] = Sr[r * s + c]! * k;
  }
  if (bearsNow(limb)) {
    TASK6[0] = task.angular.x;
    TASK6[1] = task.angular.y;
    TASK6[2] = task.angular.z;
    TASK6[3] = task.linear.x;
    TASK6[4] = task.linear.y;
    TASK6[5] = task.linear.z;
    let t: Float64Array = TASK6;
    if (work.rows) {
      keepRows(work.rows, TASK6, 1, TASK_KEPT);
      t = TASK_KEPT;
    }
    for (let r = 0; r < q; r++) {
      const k = (work.rows ? spinRow(work.rows[r]!) : r < 3) ? limb.reach : 1;
      const at = openRow(b, rows++, (y[r]! - t[r]!) * k, HELD_WEIGHT);
      for (let c = 0; c < 6; c++) A[at + c] = Br[r * 6 + c]! * k;
      for (let c = 0; c < m; c++) A[at + 6 + channels[c]!] = Jr[r * m + c]! * k;
      for (let c = 0; c < s; c++) A[at + 6 + stem[c]!] = Sr[r * s + c]! * k;
    }
  }
""")
ed("  for (let i = 0; i < m; i++) H[i * m + i] = H[i * m + i]! + DAMPING;\n", "  for (let i = 0; i < m; i++) H[i * m + i] = H[i * m + i]! + DAMPING + HELD_DAMP[unknown[i]!]!;\n")
ed("""function bearingLimbs(b: WholeBodyWork, limbs: readonly Limb[]): Limb[] {
  const { bearing } = b;
  let count = 0;
  for (const limb of limbs) if (bearsNow(limb)) bearing[count++] = limb;
""", """function bearingLimbs(b: WholeBodyWork, limbs: readonly Limb[]): Limb[] {
  const { bearing } = b;
  let count = 0;
  HELD_DAMP.fill(0);
  for (const limb of limbs) if (bearsNow(limb)) {
    bearing[count++] = limb;
    for (const i of limb.memory.channels) HELD_DAMP[6 + i] = HELD_DAMPING;
  }
""")
io.open(p,'w',encoding='utf8',newline='').write(s)

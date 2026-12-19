import io, sys
spin, swing = sys.argv[1], sys.argv[2]
p='src/control/solve.ts'
s=io.open(p,encoding='utf8',newline='').read()
def ed(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
ed("bearsNow(limb) ? WEIGHT.foot : 10)", "bearsNow(limb) ? WEIGHT.foot : %s)" % swing)
ed("    const at = openRow(b, rows++, k === 0 ? spin.x : k === 1 ? spin.y : spin.z, WEIGHT.aim);", "    const at = openRow(b, rows++, k === 0 ? spin.x : k === 1 ? spin.y : spin.z, CONTACT ? %s : WEIGHT.aim);" % spin)
# the slack in absolute units
ed("    w2.C[r * n2 + nf + q] = up;\n", "    const unit = Math.max(up, down) || 1;\n    w2.C[r * n2 + nf + q] = unit;\n")
ed("    w2.C[(r + 1) * n2 + nf + q] = down;\n", "    w2.C[(r + 1) * n2 + nf + q] = unit;\n")
ed("    w2.x[nf + q] = Math.max(0, (start - up) / (up || 1), (-down - start) / (down || 1)) + 1e-3;", "    w2.x[nf + q] = Math.max(0, (start - up) / unit, (-down - start) / unit) + 1e-3;")
io.open(p,'w',encoding='utf8',newline='').write(s)

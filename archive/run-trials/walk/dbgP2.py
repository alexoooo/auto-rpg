import io
# Debug: where the ground pushed each sole in the last step, its contacts' points weighted by their impulse (ends.foot.*.pushedAt).
p='src/control/balance/sense.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="    end.load = soleLoad(body, foot);\n"
assert s.count(a)==1, s[s.find("soleLoad(body, foot)")-80:s.find("soleLoad(body, foot)")+40]
s=s.replace(a,a+"""    { let w = 0; let x = 0; let y = 0; let z = 0; let vy = 0; let vh = 0; const dbgLin = new Vector3(); const dbgAng = new Vector3();
      for (const part of foot.contactParts) for (const c of body.built.physics.contactsOf(part.segment.body, groundOnly)) {
        if (!groundContact(c, LANDED_NORMAL)) continue; const k = -c.impulse * c.normal[1]; w += k; x += k * c.point[0]; y += k * c.point[1]; z += k * c.point[2];
        motionAtToRef(part.segment, new Vector3(c.point[0], c.point[1], c.point[2]), dbgLin, dbgAng); vy += k * dbgLin.y; vh += k * Math.hypot(dbgLin.x, dbgLin.z); }
      (end as unknown as { pushedAt?: string }).pushedAt = w > 0 ? `${(x / w).toFixed(4)},${(y / w).toFixed(4)},${(z / w).toFixed(4)},${(vy / w).toFixed(4)},${(vh / w).toFixed(4)}` : ""; }
""")
s=s.replace('import { angularMomentumToRef, massCentreToRef,', 'import { angularMomentumToRef, massCentreToRef, motionAtToRef,')
io.open(p,'w',encoding='utf8',newline='').write(s)

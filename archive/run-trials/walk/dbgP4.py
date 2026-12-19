import io
# Debug: where the ground pushed each sole in the last step, its contacts' points weighted by their impulse (ends.foot.*.pushedAt).
p='src/control/balance/sense.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="    end.load = soleLoad(body, foot);\n"
assert s.count(a)==1, s[s.find("soleLoad(body, foot)")-80:s.find("soleLoad(body, foot)")+40]
s=s.replace(a,a+"""    { let w = 0; let x = 0; let y = 0; let z = 0;
      for (const part of foot.contactParts) for (const c of body.built.physics.contactsOf(part.segment.body, groundOnly)) {
        if (!groundContact(c, LANDED_NORMAL)) continue; const k = -c.impulse * c.normal[1]; w += k; x += k * c.point[0]; y += k * c.point[1]; z += k * c.point[2]; }
      const asked = (end as unknown as { asked?: { at: { x: number; y: number; z: number }; force: { x: number; y: number; z: number }; moment: { x: number; y: number; z: number } } }).asked;
      const fy = asked ? asked.force.y : 0; const ax = asked && fy > 50 ? asked.at.x + asked.moment.z / fy : NaN; const az = asked && fy > 50 ? asked.at.z - asked.moment.x / fy : NaN;
      (end as unknown as { pushedAt?: string }).pushedAt = w > 0 ? `${(x / w).toFixed(3)},${(z / w).toFixed(3)},${asked ? asked.at.x.toFixed(3) : ""},${asked ? asked.at.z.toFixed(3) : ""},${ax.toFixed(3)},${az.toFixed(3)},${foot.holdNow.ankle.x.toFixed(3)},${foot.holdNow.ankle.z.toFixed(3)},${foot.ankleHold.heel.toFixed(0)},${foot.ankleHold.toe.toFixed(0)}` : ""; }
""")
io.open(p,'w',encoding='utf8',newline='').write(s)

import io
p='src/control/balance/sense.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="    end.load = soleLoad(body, foot, dt);\n"
assert s.count(a)==1
s=s.replace(a, a+"""    { let w = 0, px = 0, pz = 0;
      for (const part of foot.contactParts) for (const c of body.built.physics.contactsOf(part.segment.body, groundOnly))
        if (groundContact(c, LANDED_NORMAL)) { const k = -c.impulse * c.normal[1]; w += k; px += k * c.point[0]!; pz += k * c.point[2]!; }
      (end as unknown as { cop?: string }).cop = w > 0 ? `${(px / w).toFixed(3)}|${(pz / w).toFixed(3)}` : ""; }
""")
io.open(p,'w',encoding='utf8',newline='').write(s)

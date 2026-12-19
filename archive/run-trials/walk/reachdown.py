import io, sys
d = sys.argv[1]
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  path.y -= LATE_DESCENT * late;\n"
b=a+f"""  // A flying swing reaches below the ground as it comes: its leg goes straight to meet the body coming down.
  if ("flies" in swing && swing.flies !== undefined) {{
    path.y -= {d} * eased;
    along.y -= {d} * ds;
    accel.y -= {d} * dds;
  }}
"""
assert s.count(a)==1; s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

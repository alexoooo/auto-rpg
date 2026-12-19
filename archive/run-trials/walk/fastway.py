import io, sys, re
k = sys.argv[1]
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="  swingWayToRef(swing, underway.time, progress);\n"
b=a+f"""  if ("flies" in swing && swing.flies !== undefined) {{
    const Tw = {k} * T;
    swingProgressToRef(Math.min(1, sinceLifted(swing, underway.time) / Tw), progress);
    progress.set(progress.x, progress.y / Tw, progress.z / (Tw * Tw));
  }}
"""
assert s.count(a)==1; s=s.replace(a,b)
m=re.search(r"import \{([^}]*)\} from \"\.\./swing-path\.ts\";", s)
names=[x.strip() for x in m.group(1).split(",") if x.strip()]
for n in ["swingProgressToRef","sinceLifted"]:
    if n not in names: names.append(n)
s=s[:m.start()]+"import { "+", ".join(names)+" } from \"../swing-path.ts\";"+s[m.end():]
io.open(p,'w',encoding='utf8',newline='').write(s)

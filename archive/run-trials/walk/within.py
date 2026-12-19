import io, sys
which = sys.argv[1]  # "knee" or "all"
p='src/control/balance/balance.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="      pitch.on = running && speed > 0.1;\n"
assert s.count(a)==1
s=s.replace(a, a+"      (s.ask as unknown as { within?: boolean }).within = pitch.on;\n")
io.open(p,'w',encoding='utf8',newline='').write(s)
p='src/control/solve.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="      if ((work.fixed[i] && !inLimb[i]) || !Number.isNaN(pinned[i]!) || b.carries[i] || b.stopped[i]) continue;\n"
assert s.count(a)==1
cond = "muscles.channels[i]!.name.startsWith(\"knee.\")" if which=="knee" else "true"
b=("      const within = (ask as unknown as { within?: boolean }).within === true && " + cond + ";\n"
   "      if ((work.fixed[i] && !inLimb[i]) || !Number.isNaN(pinned[i]!) || (b.carries[i] && !within) || b.stopped[i]) continue;\n")
s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

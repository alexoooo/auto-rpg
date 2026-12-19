# A pushing stride's walk follows the body's speed past its top only while it is not slowing (the pace not below the body's).
import io
p='src/control/balance/step.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="      stepTuning.push === undefined ? 0 : v.x * ux + v.z * uz);"
assert s.count(a)==1
s=s.replace(a,"      stepTuning.push === undefined || p < v.x * ux + v.z * uz - 0.25 ? 0 : v.x * ux + v.z * uz);")
io.open(p,'w',encoding='utf8',newline='').write(s)

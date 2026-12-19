# The flying variation played as balance's run (probing run/balance through the flying task's cell).
import io
p='src/skills/locomotion/run/index.ts'
s=io.open(p,encoding='utf8',newline='').read()
a='  "flying": (body: Body, config: RunConfig) => made(body, onBalance(config, FLYING), BALANCE_SETTLED, true, true),'
assert s.count(a)==1
s=s.replace(a,'  "flying": (body: Body, config: RunConfig) => made(body, onBalance(config, FLYING.flies ? undefined : FLYING), BALANCE_SETTLED, true),')
io.open(p,'w',encoding='utf8',newline='').write(s)

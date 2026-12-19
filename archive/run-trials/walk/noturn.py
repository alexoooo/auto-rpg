import io
p='src/control/balance/balance.ts'
s=io.open(p,encoding='utf8',newline='').read()
for a,b in [("      pitch.on = running && speed > 0.1;","      pitch.on = false;"),("      s.ask.turn = running ? RUN_TURN : 0;","      s.ask.turn = running ? RUN_TURN * 0 : 0;")]:
    assert s.count(a)==1, a
    s=s.replace(a,b)
io.open(p,'w',encoding='utf8',newline='').write(s)

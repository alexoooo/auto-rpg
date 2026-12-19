# A braking running stance (the stride's pace 0.5 m/s or more under the body's speed) weighs the ground's pitching moment PW
# and the trunk's hold TW (each where 10).
import io, os
pw=os.environ.get('PW','10'); tw=os.environ.get('TW','10'); p='src/control/balance/balance.ts'
s=io.open(p,encoding='utf8',newline='').read()
a="      s.ask.turn = running ? RUN_TURN : 0;\n"
b="""      const sv = s.state.reading.velocity;
      const sp = hypot(sv.x, sv.z);
      const st = s.state.step.striding;
      const braking = running && sp > 0.1 && sp - (st ? (st[0] * sv.x + st[1] * sv.z) / sp : 0) > 0.5;
      s.ask.turn = running ? braking ? %s : RUN_TURN : 0;
""" % tw
assert s.count(a)==1; s=s.replace(a,b)
a="        pitch.weight = RUN_PITCH_WEIGHT;"
assert s.count(a)==1; s=s.replace(a,"        pitch.weight = braking ? %s : RUN_PITCH_WEIGHT;" % pw)
io.open(p,'w',encoding='utf8',newline='').write(s)

import json,math,sys
tr=json.load(open(sys.argv[1]))
for n,d in sorted(tr.items()):
  r=[x for x in d['rows'] if x[1] is not None]; t=[x[0] for x in r]
  P=lambda q,c: r[q][c] if isinstance(r[q][c],dict) else json.loads(r[q][c])
  print('==',n,'asked face',r[-1][8], 'last t',t[-1])
  steps={'L':[], 'R':[]}
  for q in range(1,len(r)):
    for s,c in (('L',11),('R',12)):
      a,b=P(q-1,c),P(q,c)
      if a['y']>0.02 and b['y']<=0.02 or (math.hypot(b['x']-a['x'],b['z']-a['z'])<0.003 and q>1 and math.hypot(a['x']-P(q-2,c)['x'],a['z']-P(q-2,c)['z'])>0.01):
        steps[s].append(round(t[q],2))
  for q in range(0,len(r),20):
    x,y,z,w=r[q][4:8]; yaw=math.atan2(2*(x*z+w*y),1-2*(x*x+y*y)); face=r[q][8]
    err=(yaw-face+math.pi)%(2*math.pi)-math.pi if face is not None else float('nan')
    j0=max(0,q-10); j1=min(len(r)-1,q+10); vx=(r[j1][1]-r[j0][1])/(t[j1]-t[j0]); vz=(r[j1][2]-r[j0][2])/(t[j1]-t[j0])
    L,R=P(q,11),P(q,12)
    print(f"  t {t[q]:5.2f} yaw {yaw:+.2f} face {face if face is None else round(face,2)} err {err:+.2f} | v {math.hypot(vx,vz):.2f} toward {math.atan2(vx,vz):+.2f} | feet apart {math.hypot(L['x']-R['x'],L['z']-R['z']):.2f}, y {L['y']:.3f}/{R['y']:.3f} | centre y {r[q][3]:.3f}")

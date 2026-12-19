import json,math,sys
D=json.load(open(sys.argv[1]))
def J(s):
  try: return json.loads(s) if isinstance(s,str) else s
  except Exception: return None
def rot(q,v):
  x,y,z,w=q; vx,vy,vz=v
  tx=2*(y*vz-z*vy); ty=2*(z*vx-x*vz); tz=2*(x*vy-y*vx)
  return (vx+w*tx+(y*tz-z*ty), vy+w*ty+(z*tx-x*tz), vz+w*tz+(x*ty-y*tx))
for n,d in D.items():
  r=[y for y in d['rows'] if y[1] is not None]; t=[y[0] for y in r]; N=len(r)
  hd=next(y[9] for y in r if y[9] is not None and y[0]>3); fx,fz=math.sin(hd),math.cos(hd)
  al=[y[1]*fx+y[2]*fz for y in r]
  # the gate's speed: distance over the last second
  hz=120; sp1=[(al[i]-al[i-hz])/(t[i]-t[i-hz]) if i>=hz else None for i in range(N)]
  first36=next((t[i] for i in range(N) if sp1[i] is not None and sp1[i]>=3.6),None)
  down=next((t[i] for i in range(N) if r[i][4]),None)
  stopat=next((t[i] for i in range(N) if r[i][8] is not None and t[i]>3),None)
  print(f"== {n}: 1-s speed first >= 3.6 at {first36} (deadline 5.0); stop (stepPace set) at {stopat}; down at {down}")
  print("   1-s speed at 3,4,5,6,8 s:", [round(sp1[int(s*hz)],2) if int(s*hz)<N and sp1[int(s*hz)] else None for s in (3,4,5,6,8)])
  if n=='dafe2cb1' and stopat:
    i0=t.index(stopat)-24
    def v(i): j0,j1=max(0,i-3),min(N-1,i+3); return (al[j1]-al[j0])/(t[j1]-t[j0])
    for i in range(1,min(N,i0+150)):
      if i<i0: continue
      for side,ti,fc in (('L',5,15),('R',6,16)):
        if r[i][ti] and not r[i-1][ti]:
          F=J(r[i][fc]); lead=(F['x']-r[i][1])*fx+(F['z']-r[i][2])*fz
          u=rot(r[i][11:15],(0,1,0)); pitch=math.atan2(u[0]*fx+u[2]*fz,u[1])
          U,L=J(r[i][17]),J(r[i][18]); tr=math.degrees(math.atan2((U['x']-L['x'])*fx+(U['z']-L['z'])*fz,U['y']-L['y']))
          after=v(min(N-1,i+24))
          print(f"   {t[i]:.2f} {side} lands {lead:+.3f} m ahead of centre | speed {v(i):.2f} -> {after:.2f} 0.2 s on | pelvis {pitch:+.2f} trunk {tr:+.1f} deg | stepPace {r[i][8]} asked lean {r[i][10]} | cy {r[i][3]:.3f}")

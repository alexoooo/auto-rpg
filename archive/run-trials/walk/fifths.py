import json,math,sys
def rot(q,v):
  x,y,z,w=q; vx,vy,vz=v
  tx=2*(y*vz-z*vy); ty=2*(z*vx-x*vz); tz=2*(x*vy-y*vx)
  return (vx+w*tx+(y*tz-z*ty), vy+w*ty+(z*tx-x*tz), vz+w*tz+(x*ty-y*tx))
for name,code in (('main','1d4c2a8a8274'),('lean .28','d09054c0682d'),('sweep','a55736cbbf89')):
  d=json.load(open(f'.tmp/hub/man-walk-run-its-way-mxf4i7a5/probe-{code}/trace.json'))['fc705d46']
  r=[y for y in d['rows'] if y[1] is not None]; t=[y[0] for y in r]
  # columns: 1 cx 2 cz 3 cy 4 tL 5 tR 6 phase 7 pace 8 heading 9 hipR 10 kneeR 11 ankleR 12 a29 13 c29 14 p29 15 v29 16 a32 17 p32 18 a33 19 p33 20-23 q 24 foot
  q0=r[5][20:24]; up0=rot(q0,(0,1,0))
  stances=[]; on=None
  for i in range(1,len(r)):
    if r[i][5] and not r[i-1][5]: on=i
    if on is not None and not r[i][5] and r[i-1][5]:
      if 6<=t[on]<=11: stances.append((on,i))
      on=None
  print('==',name,'stances',len(stances),'down?',d.get('down'))
  acc=[[0]*12 for _ in range(5)]; cnt=[0]*5
  for a,b in stances:
    for i in range(a,b):
      f=min(4,int(5*(i-a)/(b-a))); y=r[i]; hd=y[8]; fx,fz=math.sin(hd),math.cos(hd)
      u=rot(y[20:24],(0,1,0)); pitch=math.atan2(u[0]*fx+u[2]*fz,u[1])
      j0,j1=max(0,i-3),min(len(r)-1,i+3); sp=((r[j1][1]-r[j0][1])*fx+(r[j1][2]-r[j0][2])*fz)/(t[j1]-t[j0])
      hr=(r[min(i+1,len(r)-1)][9]-r[max(i-1,0)][9])/(t[min(i+1,len(r)-1)]-t[max(i-1,0)])
      vals=[y[9],hr,y[12],y[13],y[14],y[15],y[10],y[17],y[11],y[19],pitch,sp]
      for k,v in enumerate(vals): acc[f][k]+=v
      cnt[f]+=1
  dur=sum(t[b]-t[a] for a,b in stances)/len(stances)
  print(f'  stance {dur:.3f} s')
  print('  fifth | hip ang  rate | hipflex act ceil  pulled vel | knee ang pulled | ankle ang pulled | pelvis pitch | speed')
  for f in range(5):
    m=[v/cnt[f] for v in acc[f]]
    print(f"  {f+1}     | {m[0]:+.2f} {m[1]:+.2f} | {m[2]:.2f} {m[3]:+7.1f} {m[4]:+7.1f} {m[5]:+.2f} | {m[6]:.2f} {m[7]:+7.1f} | {m[8]:+.2f} {m[9]:+7.1f} | {m[10]:+.3f} | {m[11]:.2f}")

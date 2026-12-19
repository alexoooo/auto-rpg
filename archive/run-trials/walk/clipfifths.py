# The clips' centre of mass (Dempster's segment fractions on the BVH bones) and its forward speed by stance fifths.
import math,sys,re
def parse(path):
  txt=open(path).read().split('MOTION')
  toks=txt[0].split(); i=0; joints=[]; stack=[]
  while i<len(toks):
    t=toks[i]
    if t in('ROOT','JOINT'): joints.append({'name':toks[i+1],'parent':stack[-1] if stack else None,'end':False}); i+=2
    elif t=='End': joints.append({'name':joints[stack[-1]]['name']+'_end','parent':stack[-1],'end':True}); i+=2
    elif t=='{': stack.append(len(joints)-1); i+=1
    elif t=='}': stack.pop(); i+=1
    elif t=='OFFSET': joints[-1]['off']=[float(x) for x in toks[i+1:i+4]]; i+=4
    elif t=='CHANNELS': n=int(toks[i+1]); joints[-1]['ch']=toks[i+2:i+2+n]; i+=2+n
    else: i+=1
  lines=txt[1].strip().split('\n'); dt=float(lines[1].split(':')[1]); frames=[[float(x) for x in l.split()] for l in lines[2:]]
  return joints,dt,frames
def mul(a,b): return [[sum(a[i][k]*b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
def R(ax,deg):
  c,s=math.cos(math.radians(deg)),math.sin(math.radians(deg))
  return {'X':[[1,0,0],[0,c,-s],[0,s,c]],'Y':[[c,0,s],[0,1,0],[-s,0,c]],'Z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax]
def positions(joints,f):
  k=0; G=[None]*len(joints); P=[None]*len(joints)
  for j,J in enumerate(joints):
    off=J['off']; rot=[[1,0,0],[0,1,0],[0,0,1]]; pos=None
    for c in J.get('ch',[]):
      v=f[k]; k+=1
      if c.endswith('position'): pos=(pos or [0,0,0]); pos['XYZ'.index(c[0])]=v
      else: rot=mul(rot,R(c[0],v))
    if J['parent'] is None: P[j]=pos; G[j]=rot
    else:
      pg=G[J['parent']]; pp=P[J['parent']]
      P[j]=[pp[i]+sum(pg[i][m]*off[m] for m in range(3)) for i in range(3)]; G[j]=mul(pg,rot)
  return {J['name']:P[j] for j,J in enumerate(joints)}
# Dempster (Winter 2009 table 4.1) fractions, each between two points (proximal share at its CoM fraction).
SEG=[('LeftUpLeg','LeftLeg',.100,.433),('RightUpLeg','RightLeg',.100,.433),('LeftLeg','LeftFoot',.0465,.433),('RightLeg','RightFoot',.0465,.433),
 ('LeftFoot','LeftToeBase',.0145,.5),('RightFoot','RightToeBase',.0145,.5),('Hips','Neck',.578*0.86,.5),('Neck','Head_end',.081,.5),
 ('LeftArm','LeftForeArm',.028,.436),('RightArm','RightForeArm',.028,.436),('LeftForeArm','LeftHand',.022,.682),('RightForeArm','RightHand',.022,.682)]
for path in sys.argv[1:]:
  joints,dt,frames=parse(path); ps=[positions(joints,f) for f in frames]
  tot=sum(s[2] for s in SEG)
  com=[[sum(s[2]*(p[s[0]][i]+s[3]*(p[s[1]][i]-p[s[0]][i])) for s in SEG)/tot for i in range(3)] for p in ps]
  n=len(com); dx=com[-1][0]-com[0][0]; dz=com[-1][2]-com[0][2]; L=math.hypot(dx,dz); fx,fz=dx/L,dz/L
  al=[c[0]*fx+c[2]*fz for c in com]
  # low-pass: a centred moving mean over 1/8 Hz... 15 frames (~0.125 s at 120 Hz) is too wide for fifths; take 5 (~42 ms)
  W=2; sp=[(al[min(n-1,i+W)]-al[max(0,i-W)])/((min(n-1,i+W)-max(0,i-W))*dt) for i in range(n)]
  mean=sum(sp[5:-5])/len(sp[5:-5])
  out=[]
  for side in ('Left','Right'):
    h=[min(p[side+'Foot'][1],p[side+'ToeBase'][1],p[side+'ToeBase_end'][1]) for p in ps]; floor=min(h)
    on=[x<floor+0.8 for x in h]  # within 0.8 units (~2 cm) of its lowest
    i=1
    while i<n:
      if on[i] and not on[i-1]:
        j=i
        while j<n and on[j]: j+=1
        if j<n: out.append((side,i,j))
        i=j
      i+=1
  print(f'== {path.split("/")[-1]}: {n} frames, mean centre speed {mean:.2f} units/s, {len(out)} stances')
  for side,a,b in out:
    fifth=[sp[a+int(k*(b-a)/5)] for k in range(5)]+[sp[b]]
    print(f'  {side:5s} stance {(b-a)*dt:.3f} s | speed at fifths/mean: '+' '.join(f'{v/mean:.3f}' for v in fifth)+f' | brake {min(sp[a:b+1])/mean-sp[a]/mean:+.3f} gain to off {sp[b]/mean-min(sp[a:b+1])/mean:+.3f}')

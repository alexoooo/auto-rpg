import json,sys,math,statistics as st
q=lambda s: json.loads(s) if isinstance(s,str) else s
def rot(Q,v):
    x,y,z,w=Q['x'],Q['y'],Q['z'],Q['w']; vx,vy,vz=v
    tx=2*(y*vz-z*vy); ty=2*(z*vx-x*vz); tz=2*(x*vy-y*vx)
    return (vx+w*tx+y*tz-z*ty, vy+w*ty+z*tx-x*tz, vz+w*tz+x*ty-y*tx)
def ang(a,b):
    d=abs(a['x']*b['x']+a['y']*b['y']+a['z']*b['z']+a['w']*b['w']); return math.degrees(2*math.acos(min(1,d)))
for path in sys.argv[1:]:
    J=json.load(open(path)); P=J[next(iter(J))]['paths']
    def I(s):
        m=[i+1 for i,p in enumerate(P) if p.endswith(s)]; return m[0] if m else None
    ic=I('reading.centre'); iv=I('reading.velocity'); T_=lambda r,i: str(r[i]).lower()=='true'
    L=[]
    for k,T in J.items():
        R=T['rows']
        for s in ('left','right'):
            it,im,ir,ith,ish=I('foot.%s.touching'%s),I('foot.%s.middle'%s),I('foot.%s.rotation'%s),I('thigh.%s.rotation'%s),I('shank.%s.rotation'%s)
            off=0
            for i in range(1,min(len(R),1750)):
                a,b=T_(R[i-1],it),T_(R[i],it)
                if a and not b: off=i
                if b and not a:
                    v=q(R[i][iv]); sp=math.hypot(v['x'],v['z'])
                    if sp<2.5: continue
                    h=(v['x']/sp,v['z']/sp); m=q(R[i][im]); c=q(R[i][ic])
                    n=rot(q(R[i][ir]),(0,1,0)) if ir else None
                    pitch=math.degrees(math.asin(max(-1,min(1,n[0]*h[0]+n[2]*h[1])))) if n else float('nan')
                    L.append((ang(q(R[i][ith]),q(R[i][ish])),(m['x']-c['x'])*h[0]+(m['z']-c['z'])*h[1],c['y'],math.dist((m['x'],m['y'],m['z']),(c['x'],c['y'],c['z'])),pitch,(i-off)/120,sp))
    kn=[x[0] for x in L]; mean=lambda i: st.mean(x[i] for x in L)
    print(path.split('/')[-1]); print('  %d landings | knee %.1f, 5th %.1f, under 30: %.1f%% | sole ahead %+.3f | centre %.3f | line %.3f | sole normal toward heading %+.1f deg (sd %.1f) | speed %.2f'%(len(L),mean(0),sorted(kn)[len(L)//20],100*sum(k<30 for k in kn)/len(L),mean(1),mean(2),mean(3),mean(4),st.pstdev(x[4] for x in L),mean(6)))
    S=[x for x in L if 0.2<x[5]<0.45]; a=[x[5] for x in S]; ma=st.mean(a)
    for j,name in ((0,'knee'),(1,'ahead'),(4,'pitch')):
        y=[x[j] for x in S]; my=st.mean(y); sl=sum((u-ma)*(w-my) for u,w in zip(a,y))/sum((u-ma)**2 for u in a)
        print('    %s per 0.1 s more swing: %+.3f'%(name,sl/10))

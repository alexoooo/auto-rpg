import json,sys,math,statistics as st
def read(path):
    J=json.load(open(path)); k0=next(iter(J)); P=J[k0]['paths']
    I=lambda s:[i+1 for i,p in enumerate(P) if p.endswith(s)][0]
    q=lambda s: json.loads(s) if isinstance(s,str) else s
    def ang(a,b):
        d=abs(a['x']*b['x']+a['y']*b['y']+a['z']*b['z']+a['w']*b['w']); return math.degrees(2*math.acos(min(1,d)))
    ic=I('reading.centre'); iv=I('reading.velocity'); idn=I('view.down')
    sides={s:(I('foot.%s.touching'%s),I('thigh.%s.rotation'%s),I('shank.%s.rotation'%s)) for s in ('left','right')}
    L=[]; falls=0
    for k,T in J.items():
        R=T['rows']; down=[i for i,r in enumerate(R) if str(r[idn]).lower()=='true']; end=down[0] if down else len(R); falls+=bool(down)
        for s,(it,ith,ish) in sides.items():
            prev=True; off=0
            for i in range(min(end,1800)):
                r=R[i]; t=str(r[it]).lower()=='true'
                if t and not prev and i+24<len(R):
                    v=q(r[iv]); sp=math.hypot(v['x'],v['z'])
                    if sp>=2.5:
                        kn=ang(q(r[ith]),q(r[ish])); c0=q(r[ic])['y']; lo=min(q(R[j][ic])['y'] for j in range(i,i+25)); v2=q(R[i+24][iv])
                        L.append((kn,c0-lo,sp-math.hypot(v2['x'],v2['z']),(i-off)/120,v['y'],sp))
                if prev and not t: off=i
                prev=t
    return L,falls,len(J)
for path in sys.argv[1:]:
    L,falls,n=read(path); kn=[x[0] for x in L]
    print(path.split('/')[-1]); print('  %d trials, %d traced draws down | %d landings at 2.5 m/s+ | knee mean %.1f, 5th pct %.1f, under 30: %.1f%% | drops > 5 cm %d | mean speed %.2f'%(n,falls,len(L),st.mean(kn),sorted(kn)[len(L)//20],100*sum(k<30 for k in kn)/len(L),sum(x[1]>0.05 for x in L),st.mean(x[5] for x in L)))
    S=[x for x in L if 0.2<x[3]<0.45]; a=[x[3] for x in S]; k=[x[0] for x in S]; ma,mk=st.mean(a),st.mean(k)
    sl=sum((x-ma)*(y-mk) for x,y in zip(a,k))/sum((x-ma)**2 for x in a)
    r=sl*st.pstdev(a)/st.pstdev(k)
    print('  knee against the swing time of that foot (0.2-0.45 s, n %d): %+.0f deg per 0.1 s, r %+.2f; swing mean %.3f s'%(len(S),sl/10,r,ma))
    vy=[x[4] for x in L]; mv=st.mean(vy); sl2=sum((x-mv)*(y-st.mean(kn)) for x,y in zip(vy,kn))/sum((x-mv)**2 for x in vy)
    print('  knee against vertical speed at touchdown: %+.0f deg per 0.1 m/s faster down; mean vy %.2f'%(-sl2/10,mv))
    for a_,b_ in ((0,30),(30,40),(40,90)):
        T=[x for x in L if a_<=x[0]<b_]
        if T: print('    knee %2d-%2d: %4d | speed lost %+.2f'%(a_,b_,len(T),st.mean(x[2] for x in T)))

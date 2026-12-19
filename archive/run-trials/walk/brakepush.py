import json,math,sys
code=sys.argv[1]
D=json.load(open(f'.tmp/hub/man-walk-run-its-way-mxf4i7a5/probe-{code}/trace.json'))
for n,d in D.items():
  if n not in ('941d249a','fc705d46'): continue
  r=[x for x in d['rows'] if x[1] is not None]; t=[x[0] for x in r]
  a=[x for x in r if 6<x[0]][0]; b=[x for x in r if 12<x[0]][0]; h=math.atan2(b[1]-a[1],b[2]-a[2]); fx,fz=math.sin(h),math.cos(h)
  al=[x[1]*fx+x[2]*fz for x in r]
  def v(i): j0=max(0,i-3); j1=min(len(r)-1,i+3); return (al[j1]-al[j0])/(t[j1]-t[j0])
  out=[]
  for side,ti in (('L',4),('R',5)):
    on=None
    for i in range(1,len(r)):
      if r[i][ti] and not r[i-1][ti]: on=i
      if not r[i][ti] and r[i-1][ti] and on is not None:
        if 7<t[on]<15:
          vs=[v(j) for j in range(on,i)]; k=min(range(len(vs)),key=lambda q:vs[q])
          out.append((t[on],side,v(on),vs[k],(k)/(len(vs)),v(i),t[i]-t[on]))
        on=None
  out.sort()
  br=[o[3]-o[2] for o in out]; pu=[o[5]-o[3] for o in out]
  print(f'== {n} mean brake {sum(br)/len(br):+.2f} push {sum(pu)/len(pu):+.2f} net {(sum(pu)+sum(br))/len(br):+.3f} per stance; stance {sum(o[6] for o in out)/len(out):.3f}s; min at {sum(o[4] for o in out)/len(out):.2f} of stance')
  print('  '+' | '.join(f'{a:.1f}{s} {vmin-vt:+.2f}/{vl-vmin:+.2f}' for a,s,vt,vmin,f,vl,du in out[:10]))

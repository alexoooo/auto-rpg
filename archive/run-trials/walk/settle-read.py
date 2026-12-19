import json,math,sys
L=[json.loads(l) for l in open('C:/Users/ostro/RustroverProjects/auto-rpg/hub/log.jsonl') if '"probed"' in l and 'its-way' in l][-1]
print(L['code'], L['count'], L.get('failed'))
lk=json.load(open('C:/Users/ostro/RustroverProjects/auto-rpg/'+L['look']+'/look.json')); print(lk['outcomes'], lk['short'])
D=json.load(open('C:/Users/ostro/RustroverProjects/auto-rpg/'+L['trace']))
for n,d in D.items():
  r=[x for x in d['rows'] if x[1] is not None]; t=[x[0] for x in r]
  sp=[0]+[math.hypot(r[i][1]-r[i-1][1],r[i][2]-r[i-1][2])/(t[i]-t[i-1]) for i in range(1,len(r))]
  def v(i): j0=max(0,i-4); j1=min(len(r)-1,i+4); return math.hypot(r[j1][1]-r[j0][1],r[j1][2]-r[j0][2])/(t[j1]-t[j0])
  low=[t[i] for i in range(len(r)) if r[i][3]<0.6]; reach=next((t[i] for i in range(len(r)) if v(i)>=3.6),None)
  hand=next((t[i] for i in range(len(r)) if r[i][6]),None)
  print(f'== {n} hand-off {hand} 3.6 at {reach} fallen {(low[0],low[-1]) if low else None}')
  rows=[]
  for side,ti,pu,ce,an in (('L',4,7,9,11),('R',5,8,10,12)):
    on=None
    for i,x in enumerate(r):
      if x[ti] and on is None: on=i
      if not x[ti] and on is not None:
        if i-on>3:
          seg=r[on:i]; land=seg[:max(1,len(seg)//3)]
          rows.append((t[on],side,t[i]-t[on],v(on),v(i),min(s[pu] or 0 for s in land),min(s[pu] or 0 for s in seg),seg[-1][an],r[on][13]))
        on=None
  rows.sort()
  print('  '+' | '.join(f'{a:.1f}{s} {vb-va:+.2f}' for a,s,d_,va,vb,lt,pt,an,pc in rows if 2.4<a<16))
  print('  landing-third peak ankle N·m: '+' '.join(f'{lt:.0f}' for a,s,d_,va,vb,lt,pt,an,pc in rows if 2.4<a<20)+'  | lift angle: '+' '.join(f'{an:+.2f}' for a,s,d_,va,vb,lt,pt,an,pc in rows if 2.4<a<16))
  stop=[x for x in rows if x[0]>15]
  print('  stop stances: '+' '.join(f'{a:.2f}{s} v {va:.1f}->{vb:.1f} landpeak {lt:.0f}' for a,s,d_,va,vb,lt,pt,an,pc in stop))

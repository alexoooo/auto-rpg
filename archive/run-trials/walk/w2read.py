import json,math,sys
d0=json.load(open(sys.argv[1]))
for n,d in d0.items():
  r=[y for y in d['rows'] if y[1] is not None]; t=[y[0] for y in r]
  J=lambda s: json.loads(s) if isinstance(s,str) else s
  down=[i for i,y in enumerate(r) if y[4]]
  print('==',n,'down at', t[down[0]] if down else None, 'face', r[-1][9])
  if down: rng=range(max(0,down[0]-60),min(len(r),down[0]+4),2)
  else:
    # the stop: steps after the travel ends, where yaw error peaks
    errs=[]
    for i,y in enumerate(r):
      a,b,c,w=y[5:9]; yaw=math.atan2(2*(a*c+w*b),1-2*(a*a+b*b)); errs.append(abs((yaw-y[9]+math.pi)%(2*math.pi)-math.pi) if y[9] is not None else 0)
    m=max(range(len(r)),key=lambda i:errs[i]); rng=range(max(0,m-40),min(len(r),m+20),2)
  for i in rng:
    y=r[i]; a,b,c,w=y[5:9]; yaw=math.atan2(2*(a*c+w*b),1-2*(a*a+b*b)); e=(yaw-y[9]+math.pi)%(2*math.pi)-math.pi if y[9] is not None else float('nan')
    own=J(y[13]); o='-' if not own else f"{own.get('foot')} to ({own['to'][0]:+.2f},{own['to'][1]:+.2f}) lean {own.get('lean')} s {own.get('seconds')}" if isinstance(own,dict) and 'to' in own else str(own)[:80]
    L,R=J(y[16]),J(y[17])
    print(f"  {y[0]:6.2f} cy {y[3]:.3f} yawerr {e:+.2f} | st {y[12]} run {y[14] if y[14] is None else round(y[14],3)} legs {y[15]} | own {o} | L ({L['x']:+.2f},{L['z']:+.2f},{L['y']:.2f}) R ({R['x']:+.2f},{R['z']:+.2f},{R['y']:.2f}) c ({y[1]:+.2f},{y[2]:+.2f})")

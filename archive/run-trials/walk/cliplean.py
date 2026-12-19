import math,sys
sys.argv=[sys.argv[0]]; exec(open('.tmp/walk/clipfifths.py').read().split('for path in sys.argv[1:]:')[0])
import sys as S
for path in S.argv_files if hasattr(S,'argv_files') else ['.tmp/walk/clips/16_35.bvh','.tmp/walk/clips/16_45.bvh','.tmp/walk/clips/102_05.bvh']:
  joints,dt,frames=parse(path); ps=[positions(joints,f) for f in frames]
  hip=[p['Hips'] for p in ps]; dx=hip[-1][0]-hip[0][0]; dz=hip[-1][2]-hip[0][2]; L=math.hypot(dx,dz); fx,fz=dx/L,dz/L
  def lean(a,b,frac=0.0):
    out=[]
    for p in ps:
      lo=[p[a][i]+frac*(p[b][i]-p[a][i]) for i in range(3)] if frac else p[a]
      hi=p[b]; up=hi[1]-lo[1]; ah=(hi[0]-lo[0])*fx+(hi[2]-lo[2])*fz
      out.append(math.degrees(math.atan2(ah,up)))
    return sum(out)/len(out),min(out),max(out)
  # The navel sits about at the LowerBack→Spine joint (top of the lumbar's lower part); C7 at Neck.
  print(path.split('/')[-1])
  for nm,(a,b) in {'Hips→Neck':('Hips','Neck'),'Spine→Neck (navel to C7)':('Spine','Neck'),'Spine1→Neck (chest)':('Spine1','Neck'),'Hips→Spine (lower back)':('Hips','Spine')}.items():
    m,lo,hi=lean(a,b); print(f'  {nm:26s} mean {m:5.1f} deg  range {lo:5.1f}..{hi:5.1f}')
  # where the Spine joint sits between Hips and Neck
  p=ps[len(ps)//2]; d=lambda a,b: math.dist(p[a],p[b]); print(f'  Hips-Spine {d("Hips","Spine"):.2f}, Spine-Spine1 {d("Spine","Spine1"):.2f}, Spine1-Neck {d("Spine1","Neck"):.2f}, Hips-Neck {d("Hips","Neck"):.2f} units')

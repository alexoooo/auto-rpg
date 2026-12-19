const p=x=>typeof x==="string"?JSON.parse(x):x;
for (const f of ["old","main"]) { const T=JSON.parse(require("fs").readFileSync(`.tmp/walk/trace-crouch-${f}.json`));
 for (const [n,t] of Object.entries(T)) { const I=s=>1+t.paths.findIndex(x=>x.endsWith(s)); const rows=t.rows.filter(r=>r[0]>=15);
  const still=rows.find((r,i)=>{const v=p(r[I("reading.velocity")]); return Math.hypot(v.x,v.z)<0.1 && r[0]>15.5;}); if(!still) continue;
  const out=[]; for (const dt of [0,0.5,1,1.5,2,2.5,3]) { const r=rows.find(r=>r[0]>=still[0]+dt); if(!r) break; const c=p(r[I("reading.centre")]), s=p(r[I("reading.support")]), pl=p(r[I("plan.at")]);
   out.push(`+${dt}: h ${(c.y-s.y).toFixed(3)} plan ${(pl.y-s.y).toFixed(3)} crouch ${(+r[I("plan.crouch")]).toFixed(3)} knees ${(+r[I("knee.left flexion")]).toFixed(2)}/${(+r[I("knee.right flexion")]).toFixed(2)} g${r[I("choice.gait")]}`); }
  console.log(`${f.padEnd(4)} ${n} still at ${(still[0]-15).toFixed(2)}\n  ${out.join("\n  ")}`); } }

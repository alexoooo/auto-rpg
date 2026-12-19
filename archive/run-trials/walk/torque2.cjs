const t=Object.values(JSON.parse(require("fs").readFileSync(process.argv[2])))[0]; const p=x=>typeof x==="string"?JSON.parse(x):x;
const I=s=>1+t.paths.indexOf(s); const M="body.muscles.";
const rows=t.rows.filter(r=>r[0]>=15); const hb=rows.find(r=>!r[I("body.mind.skills.legs.legs.gaits.2.motion.runMotion.running")]);
const v0=p(hb[I("body.mind.layers.motor.balance.reading.velocity")]); const H=Math.atan2(v0.x,v0.z); const fx=Math.sin(H),fz=Math.cos(H);
const pitchOf=r=>{const {x,y,z,w}=p(r[I("body.mind.layers.view.root.rotation")]); const upx=2*(x*y-w*z), upy=1-2*(x*x+z*z), upz=2*(y*z+w*x); return Math.atan2(upx*fx+upz*fz,upy)*180/Math.PI;};
const g=(r,k,i)=>+r[I(M+k+"."+i)];
let cur=null; const catches=[];
for (const r of rows) { if (r[0]<hb[0]) continue; const sw=r[I("body.mind.layers.motor.balance.step.underway.swing.foot")];
  if (sw && (!cur || cur.sw!==sw || r[0]-cur.last>0.03)) { cur={sw, t0:r[0], rows:[], last:r[0]}; catches.push(cur); }
  if (cur) { cur.rows.push(r); cur.last=r[0]; } const pt=pitchOf(r); if (pt>100) break; }
console.log("catch  from  s    v      pitch   | stance hip: ext mean N m, act mean, rows at act>=.95, ext strength, flex rows | knee: ext mean, act mean, at .95");
for (const c of catches) { const st=c.sw.includes("left")?{hip:29,knee:32}:{hip:16,knee:19};
  const R=c.rows; const n=R.length; const mean=f=>R.reduce((a,r)=>a+f(r),0)/n;
  const hipT=mean(r=>g(r,"pulled",st.hip)), hipA=mean(r=>g(r,"activation",st.hip)); const hipSat=R.filter(r=>g(r,"activation",st.hip)>=0.95).length/n;
  const strs=R.filter(r=>g(r,"pulled",st.hip)<0&&g(r,"activation",st.hip)>0.3).map(r=>g(r,"ceiling",st.hip)/g(r,"activation",st.hip)); const str=strs.length?strs.reduce((a,b)=>a+b)/strs.length:NaN;
  const flex=R.filter(r=>g(r,"pulled",st.hip)>0).length/n;
  const kT=mean(r=>g(r,"pulled",st.knee)), kA=mean(r=>g(r,"activation",st.knee)), kSat=R.filter(r=>g(r,"activation",st.knee)>=0.95).length/n;
  const v=p(R[0][I("body.mind.layers.motor.balance.reading.velocity")]), v1=p(R[n-1][I("body.mind.layers.motor.balance.reading.velocity")]);
  console.log(`${c.sw.slice(5).padEnd(6)} ${(c.t0-15).toFixed(2)} ${(c.last-c.t0).toFixed(2)} ${Math.hypot(v.x,v.z).toFixed(2)}>${Math.hypot(v1.x,v1.z).toFixed(2)} ${pitchOf(R[0]).toFixed(0).padStart(3)}>${pitchOf(R[n-1]).toFixed(0).padStart(3)} | ${hipT.toFixed(0).padStart(5)} ${hipA.toFixed(2)} ${(hipSat*100).toFixed(0).padStart(3)}% ${str.toFixed(0)} ${(flex*100).toFixed(0).padStart(3)}% | ${kT.toFixed(0).padStart(5)} ${kA.toFixed(2)} ${(kSat*100).toFixed(0)}%`); }
// sign flips per second of the stance hip

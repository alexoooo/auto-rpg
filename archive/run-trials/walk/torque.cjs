const t=Object.values(JSON.parse(require("fs").readFileSync(process.argv[2])))[0]; const p=x=>typeof x==="string"?JSON.parse(x):x;
const I=s=>1+t.paths.indexOf(s); const M="body.muscles.";
const rows=t.rows.filter(r=>r[0]>=15); const hb=rows.find(r=>!r[I("body.mind.skills.legs.legs.gaits.2.motion.runMotion.running")]);
const v0=p(hb[I("body.mind.layers.motor.balance.reading.velocity")]); const H=Math.atan2(v0.x,v0.z); const fx=Math.sin(H),fz=Math.cos(H);
let last=-1, stance="left";
for (const r of rows) { if (r[0]<hb[0]-0.05 || r[0]-last<0.04) continue; last=r[0];
  const ph=r[I("body.mind.layers.motor.balance.step.underway.phase")], sw=r[I("body.mind.layers.motor.balance.step.underway.swing.foot")];
  if (sw) stance = sw.includes("left") ? "right" : "left";
  const q=p(r[I("body.mind.layers.view.root.rotation")]); const {x,y,z,w}=q; const upx=2*(x*y-w*z), upy=1-2*(x*x+z*z), upz=2*(y*z+w*x);
  const pitch=Math.atan2(upx*fx+upz*fz,upy)*180/Math.PI;
  const g=(k,i)=>+r[I(M+k+"."+i)]; const a=new Proxy({},{get:(_,i)=>g("activation",i)}), pu=new Proxy({},{get:(_,i)=>g("pulled",i)}), c=new Proxy({},{get:(_,i)=>g("ceiling",i)}); const v=p(r[I("body.mind.layers.motor.balance.reading.velocity")]);
  const ch = stance==="left" ? {hip:16,knee:19,ankle:20} : {hip:29,knee:32,ankle:33};
  const f=(k)=>`${a[ch[k]].toFixed(2)} ${pu[ch[k]].toFixed(0)}/${c[ch[k]].toFixed(0)}`;
  console.log(`${(r[0]-15).toFixed(2)} ${ph??"-"} ${sw?("swing "+sw.slice(5)):"     "} stance ${stance.padEnd(5)} v ${Math.hypot(v.x,v.z).toFixed(2)} pitch ${pitch.toFixed(0).padStart(4)} | hip ${f("hip")} | knee ${f("knee")} | ankle ${f("ankle")}`);
  if (pitch>100) break; }

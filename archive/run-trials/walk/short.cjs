const all=JSON.parse(require("fs").readFileSync(process.argv[2])); const p=x=>typeof x==="string"?JSON.parse(x):x;
for (const [name,t] of Object.entries(all)) {
const I=s=>1+t.paths.findIndex(x=>x.endsWith(s)); const B="body.mind.layers.motor.balance.";
const rows=t.rows.filter(r=>r[0]>=15); const hb=rows.find(r=>!r[I("runMotion.running")]);
const v0=p(hb[I("reading.velocity")]); const H=Math.atan2(v0.x,v0.z); const fx=Math.sin(H),fz=Math.cos(H), rx=Math.cos(H), rz=-Math.sin(H);
const pitchOf=r=>{const {x,y,z,w}=p(r[I("root.rotation")]); const upx=2*(x*y-w*z), upy=1-2*(x*x+z*z), upz=2*(y*z+w*x); return Math.atan2(upx*fx+upz*fz,upy)*180/Math.PI;};
// pitch moment: about the right axis (rx,0,rz): positive pitches forward? forward pitch = rotation about axis (fz? ) use right = (cos H,0,-sin H); a rotation about +right tips +y toward -forward?  report raw component.
const cats={}; const add=(k,o)=>{cats[k]??={n:0,flex:0,short:0,two:0,big:0}; const c=cats[k]; c.n++; for (const q of ["flex","short","two","big"]) c[q]+=o[q]?1:0;};
let n=0; const series=[];
for (const r of rows) { if (r[0]<hb[0]) continue; const pt=pitchOf(r); if (pt>90) break;
  const sw=r[I("swing.foot")]; const bear=p(r[I("plan.bearing")])??[]; const ph=r[I("underway.phase")];
  const st = sw ? (sw.includes("left")?29:16) : (bear.length===1 ? (bear[0].includes("left")?16:29) : null); if (st===null) continue;
  const pu=+r[I("pulled."+st)], a=+r[I("activation."+st)];
  const sm=p(r[I("shortfall.moment")]), sf=p(r[I("shortfall.force")]); const mPitch=sm.x*rx+sm.z*rz; const mag=Math.hypot(sm.x,sm.y,sm.z), fmag=Math.hypot(sf.x,sf.y,sf.z);
  const o={flex:pu>0, short: mag>5||fmag>20, big: mag>50, two: bear.length>1};
  add(o.flex?"pulls to flexion":"extends", o); add("all",o);
  series.push(`${(r[0]-15).toFixed(3)} ${ph} bear ${bear.map(b=>b.slice(5)).join("+").padEnd(10)} hip ${pu.toFixed(0).padStart(5)} a ${a.toFixed(2)} | short M ${mag.toFixed(0).padStart(4)} (pitch ${mPitch.toFixed(0)}) F ${fmag.toFixed(0)} | pitch ${pt.toFixed(0)}`); }
console.log("== "+name+" hand back "+(hb[0]-15).toFixed(2));
for (const [k,c] of Object.entries(cats)) console.log(`${k.padEnd(17)} rows ${c.n}  shortfall (M>5 N m or F>20 N) ${(100*c.short/c.n).toFixed(0)}%  big M>50 ${(100*c.big/c.n).toFixed(0)}%  two soles ${(100*c.two/c.n).toFixed(0)}%`);
if (process.argv[3]) console.log(series.filter((_,i)=>i%+process.argv[3]===0).join("\n"));
}

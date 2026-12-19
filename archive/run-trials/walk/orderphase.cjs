const path=require("path");const B="body.mind.layers.motor.balance.";const rows=[];const name=process.argv[2];
for(let K=0;K<5;K++){const A=require(path.resolve(".tmp/walk/r5-"+name+"-"+K+".json"));
for(const [id,t] of Object.entries(A)){const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
if(R.findIndex(r=>String(r[ix("body.mind.layers.view.down")])==="true")>=0)continue;
let vx=0,vz=0;for(let j=1740;j<1800;j++){const v=g(j,B+"reading.velocity");vx+=v.x;vz+=v.z}const s0=Math.hypot(vx,vz);const ux=vx/s0,uz=vz/s0;
const along=j=>{const v=g(j,B+"reading.velocity");return v.x*ux+v.z*uz};const sp=j=>{const v=g(j,B+"reading.velocity");return Math.hypot(v.x,v.z)};
let t25=null,t15=null,t05=null;for(let j=1800;j<2300;j++){const a=along(j);if(t25===null&&a<2.5)t25=j;if(t15===null&&a<1.5)t15=j;if(t05===null&&a<0.5){t05=j;break}}
let still=null,run=0;for(let j=1800;j<R.length;j++){if(sp(j)<0.15){run++;if(run>=60){still=j-59;break}}else run=0}
const flown=g(1800,B+"step.underway.flown")===true;const ph=g(1800,B+"step.underway.phase");
const lf=g(1800,B+"reading.ends.foot.left.load"),rf=g(1800,B+"reading.ends.foot.right.load");
rows.push({flown,ph,loaded:(Number(lf)+Number(rf))>0.5,mid:(t15-t25)/120,still:still===null?NaN:(still-1800)/120,to25:(t25-1800)/120,speed:along(1800)})}}
const grp=(name,f)=>{const a=rows.filter(f);const m=q=>a.filter(r=>!isNaN(r[q])).reduce((s,r)=>s+r[q],0)/a.filter(r=>!isNaN(r[q])).length;console.log(name.padEnd(22),"n",a.length,"speed",m("speed").toFixed(2),"to 2.5",m("to25").toFixed(3),"2.5->1.5",m("mid").toFixed(3),"still",m("still").toFixed(3))};
grp("all",r=>true);grp("no sole loaded",r=>!r.loaded);grp("a sole loaded",r=>r.loaded);
const xs=rows.filter(r=>!isNaN(r.still));const sorted=[...xs].sort((a,b)=>b.still-a.still);const third=Math.round(xs.length/3);
console.log("slowest third: in the air at the order",sorted.slice(0,third).filter(r=>!r.loaded).length,"of",third,"| quickest two thirds:",sorted.slice(third).filter(r=>!r.loaded).length,"of",xs.length-third);

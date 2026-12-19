const path=require("path");const B="body.mind.layers.motor.balance.";const A=require(path.resolve(process.argv[2]));const out=[];
for(const [id,t] of Object.entries(A)){const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
if(R.findIndex(r=>String(r[ix("body.mind.layers.view.down")])==="true")>=0)continue;
const v0=g(1790,B+"reading.velocity");const s0=Math.hypot(v0.x,v0.z);const ux=v0.x/s0,uz=v0.z/s0;
const al=(o,c)=>(o[0]-c.x)*ux+(o[1]-c.z)*uz;
const swings=[];let cur=null;
for(let j=1800;j<Math.min(R.length,2200);j++){const ph=g(j,B+"step.underway.phase"),ft=g(j,B+"step.underway.swing.foot");
if(ph==="swing"&&(!cur||cur.foot!==ft||cur.end!==null)){if(cur&&cur.end===null)cur.end=j;cur={foot:ft,start:j,end:null,whose:g(j,B+"step.underway.whose")};swings.push(cur)}
else if(ph!=="swing"&&cur&&cur.end===null)cur.end=j}
if(cur&&cur.end===null)cur.end=Math.min(R.length,2200)-1;
swings.forEach((s,k)=>{const j0=s.start,j1=s.end;const c0=g(j0,B+"reading.centre"),v0_=g(j0,B+"reading.velocity"),c1=g(j1,B+"reading.centre"),v1=g(j1,B+"reading.velocity");
const sp1=v1.x*ux+v1.z*uz;if(sp1>1.4||sp1<0.3)return;
const to0=g(j0,B+"step.underway.swing.to"),to1=g(j1-1,B+"step.underway.swing.to");const side=String(s.foot).includes("right")?"right":"left";const sole=g(j1,B+"reading.ends.foot."+side+".middle");
const w=Math.sqrt(9.81/c1.y);const xi=[c1.x+v1.x/w,c1.z+v1.z/w];
const next=swings[k+1]&&swings[k+1].start<1800+300?swings[k+1]:null;
out.push({id:id.slice(0,8),k,whose:s.whose,again:!!next,t0:(j0-1800)/120,swing:(j1-j0)/120,sp0:v0_.x*ux+v0_.z*uz,sp1,aimLift:to0?al(to0,c1):NaN,aimLand:to1?al(to1,c1):NaN,sole:al([sole.x,sole.z],c1),cp:al(xi,c1),h:c1.y})})}
const groups={};for(const r of out){const key=r.whose+(r.again?" then another":" last");(groups[key]??=[]).push(r)}
const f=x=>x.toFixed(3);
for(const [key,rs] of Object.entries(groups)){const m=q=>rs.reduce((a,r)=>a+r[q],0)/rs.length;console.log(key.padEnd(26),"n",rs.length,"begun",f(m("t0")),"swing",f(m("swing")),"speed lift",f(m("sp0")),"land",f(m("sp1")),"aim@lift",f(m("aimLift")),"aim@land",f(m("aimLand")),"sole",f(m("sole")),"cp",f(m("cp")),"room",f(m("sole")-m("cp")),"h",f(m("h")))}
console.log("recovery then another, one by one:");out.filter(r=>r.whose==="recovery"&&r.again).forEach(r=>console.log(" ",r.id,r.k,"t",f(r.t0),"sw",f(r.swing),"v",f(r.sp0),"->",f(r.sp1),"aim lift",f(r.aimLift),"land",f(r.aimLand),"sole",f(r.sole),"cp",f(r.cp),"room",f(r.sole-r.cp)));

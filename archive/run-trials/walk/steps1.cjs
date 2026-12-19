const path=require("path");const B="body.mind.layers.motor.balance.";
const [file,want]=process.argv.slice(2);const A=require(path.resolve(file));
for(const [id,t] of Object.entries(A)){if(!id.startsWith(want))continue;const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
let last="";const v0=g(1790,B+"reading.velocity");const s0=Math.hypot(v0.x,v0.z);const ux=v0.x/s0,uz=v0.z/s0;
for(let j=1800;j<R.length;j++){const ph=g(j,B+"step.underway.phase"),wh=g(j,B+"step.underway.whose");const key=ph+"/"+wh;
if(key!==last||j%30===0){const c=g(j,B+"reading.centre"),v=g(j,B+"reading.velocity");const L=g(j,B+"reading.ends.foot.left.middle"),Rr=g(j,B+"reading.ends.foot.right.middle");
const m=[(L.x+Rr.x)/2-c.x,(L.z+Rr.z)/2-c.z];const sp=Math.hypot(v.x,v.z);
if(key!==last||sp>0.05)console.log(((j-1800)/120).toFixed(2),key.padEnd(16),"v",(v.x*ux+v.z*uz).toFixed(2),(v.x*uz-v.z*ux).toFixed(2),"mid",(m[0]*ux+m[1]*uz).toFixed(3),(m[0]*uz-m[1]*ux).toFixed(3),"L",((L.x-c.x)*ux+(L.z-c.z)*uz).toFixed(2),((L.x-c.x)*uz-(L.z-c.z)*ux).toFixed(2),"R",((Rr.x-c.x)*ux+(Rr.z-c.z)*uz).toFixed(2),((Rr.x-c.x)*uz-(Rr.z-c.z)*ux).toFixed(2));last=key}}}

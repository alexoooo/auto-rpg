const path=require("path");const B="body.mind.layers.motor.balance.";
const [file,want,from,to]=process.argv.slice(2);const A=require(path.resolve(file));
for(const [id,t] of Object.entries(A)){if(!id.startsWith(want))continue;const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
console.log(t.paths.filter(p=>/load|bearing|stride|flown|unload|push/.test(p)).join(" "));
const v0=g(1790,B+"reading.velocity");const s0=Math.hypot(v0.x,v0.z);const ux=v0.x/s0,uz=v0.z/s0;
for(let j=1800+Math.round(from*120);j<=1800+Math.round(to*120);j++){const c=g(j,B+"reading.centre");const L=g(j,B+"reading.ends.foot.left.middle"),Rr=g(j,B+"reading.ends.foot.right.middle");
console.log(((j-1800)/120).toFixed(3),String(g(j,B+"step.underway.phase")).padEnd(6),String(g(j,B+"step.underway.whose")).padEnd(9),String(g(j,B+"step.underway.swing.foot")).padEnd(11),"flown",String(g(j,B+"step.underway.flown")).padEnd(5),
"loadL",Number(g(j,B+"reading.ends.foot.left.load")).toFixed(1),"loadR",Number(g(j,B+"reading.ends.foot.right.load")).toFixed(1),"L",((L.x-c.x)*ux+(L.z-c.z)*uz).toFixed(2),L.y.toFixed(2),"R",((Rr.x-c.x)*ux+(Rr.z-c.z)*uz).toFixed(2),Rr.y.toFixed(2),"Rworld",(Rr.x*ux+Rr.z*uz).toFixed(3),"h",c.y.toFixed(3))}}

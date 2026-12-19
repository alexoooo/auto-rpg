const path=require("path");const B="body.mind.layers.motor.balance.";const name=process.argv[2];const land=[];
for(let K=0;K<5;K++){const A=require(path.resolve(".tmp/walk/r5-"+name+"-"+K+".json"));
for(const [id,t] of Object.entries(A)){const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
const d=R.findIndex(r=>String(r[ix("body.mind.layers.view.down")])==="true");const end=d>=0?d:1800;if(d>=1860)continue;
let prevLoad={left:0,right:0};let air=0;
for(let j=360;j<end;j++){const L=Number(g(j,B+"reading.ends.foot.left.load")),Rl=Number(g(j,B+"reading.ends.foot.right.load"));
if(L+Rl<0.5){air++;prevLoad={left:L,right:Rl};continue}
for(const side of ["left","right"]){const now=side==="left"?L:Rl;if(prevLoad[side]<0.5&&now>=0.5&&air>=3){let knee=0;for(let k=j;k<Math.min(end,j+15);k++){const tq=String(g(k,B+"plan.torques"));const m=tq.split("|").find(s=>s.startsWith("knee."+side+" flexion"));if(m){const r=Math.abs(Number(m.split(":")[1]));if(r>knee)knee=r}}
const c=g(j,B+"reading.centre"),v=g(j,B+"reading.velocity");land.push({id:id.slice(0,8)+"/"+K,t:(j-1800)/120,knee,h:c.y,vy:v.y,air:air/120,fell:d>=0,toFall:d>=0?(d-j)/120:NaN})}}
air=0;prevLoad={left:L,right:Rl}}}}
const bins=[[0,0.8],[0.8,1],[1,1.3],[1.3,1.6],[1.6,99]];
for(const [a,b] of bins){const s=land.filter(l=>l.knee>=a&&l.knee<b);const m=q=>s.reduce((x,l)=>x+l[q],0)/s.length;console.log(("knee "+a+"-"+b).padEnd(14),"n",String(s.length).padStart(5),"h",m("h").toFixed(3),"vy",m("vy").toFixed(2),"flight",m("air").toFixed(3))}
console.log("each fall's last landings (within 1 s before down):");
land.filter(l=>l.fell&&l.toFall<1).forEach(l=>console.log(" ",l.id,"t",l.t.toFixed(2),"down in",l.toFall.toFixed(2),"knee",l.knee.toFixed(2),"h",l.h.toFixed(3),"vy",l.vy.toFixed(2),"flight",l.air.toFixed(3)));
const sorted=[...land].sort((a,b)=>b.knee-a.knee);console.log("landings",land.length,"; share over 1:",(land.filter(l=>l.knee>1).length/land.length).toFixed(2),"; highest knee asks:",sorted.slice(0,6).map(l=>l.id+(l.fell?"*":"")+" "+l.knee.toFixed(2)).join(", "));

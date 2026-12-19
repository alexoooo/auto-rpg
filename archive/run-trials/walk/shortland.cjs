const path=require("path");const B="body.mind.layers.motor.balance.";const name=process.argv[2];const L=[];
for(let K=0;K<5;K++){const A=require(path.resolve(".tmp/walk/r5-"+name+"-"+K+".json"));
for(const [id,t] of Object.entries(A)){const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
const d=R.findIndex(r=>String(r[ix("body.mind.layers.view.down")])==="true");const end=d>=0?Math.min(d,1800):1800;let lift=null;
for(let j=361;j<end;j++){const f0=g(j-1,B+"step.underway.flown"),f1=g(j,B+"step.underway.flown");if(f0!==true&&f1===true)lift=j;if(f0!==true||f1===true||lift===null)continue;
const v=g(j,B+"reading.velocity");const s=Math.hypot(v.x,v.z);if(s<2.6)continue;const c=g(j,B+"reading.centre");
const lf=String(g(j,B+"step.underway.swing.foot"));const side=lf.includes("left")?"left":"right";const m=g(j,B+"reading.ends.foot."+side+".middle");const m0=g(lift,B+"reading.ends.foot."+side+".middle");const c0=g(lift,B+"reading.centre");const v0=g(lift,B+"reading.velocity");const s0=Math.hypot(v0.x,v0.z);
L.push({id:id.slice(0,8)+"/"+K,fall:d>=0&&d>j&&d-j<180,ahead:((m.x-c.x)*v.x+(m.z-c.z)*v.z)/s,y:m.y,flight:(j-lift)/120,atLift:((m0.x-c0.x)*v0.x+(m0.z-c0.z)*v0.z)/s0,yLift:m0.y,vy:g(lift,B+"reading.velocity").y})}}}
const show=(n,a)=>{const m=q=>a.reduce((s,x)=>s+x[q],0)/a.length;console.log(n.padEnd(20),"n",String(a.length).padStart(5),"falls<1.5s",a.filter(x=>x.fall).length,"ahead",m("ahead").toFixed(3),"sole y",m("y").toFixed(3),"flight",m("flight").toFixed(3),"swing foot at lift: ahead",m("atLift").toFixed(3),"up",m("yLift").toFixed(3),"rise at lift",m("vy").toFixed(2))};
show("ahead under 0.10",L.filter(x=>x.ahead<0.10));show("ahead 0.10 or more",L.filter(x=>x.ahead>=0.10));
show("flight < 0.03",L.filter(x=>x.flight<0.03));show("sole y > 0.05",L.filter(x=>x.y>0.05));
const s=L.filter(x=>x.ahead<0.10);console.log("short, flight under 0.03:",s.filter(x=>x.flight<0.03).length,"; sole middle over 5 cm up:",s.filter(x=>x.y>0.05).length,"; swing foot behind at lift:",s.filter(x=>x.atLift<0).length,"of",s.length);

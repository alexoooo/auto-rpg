const path=require("path");const B="body.mind.layers.motor.balance.";const name=process.argv[2];const L=[];
for(let K=0;K<5;K++){const A=require(path.resolve(".tmp/walk/r5-"+name+"-"+K+".json"));
for(const [id,t] of Object.entries(A)){const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
const d=R.findIndex(r=>String(r[ix("body.mind.layers.view.down")])==="true");const end=d>=0?Math.min(d,1800):1800;let lift=null;
for(let j=361;j<end;j++){const f0=g(j-1,B+"step.underway.flown"),f1=g(j,B+"step.underway.flown");if(f0!==true&&f1===true)lift=j;if(f0!==true||f1===true||lift===null)continue;
const v=g(j,B+"reading.velocity");const s=Math.hypot(v.x,v.z);if(s<2.6)continue;
const lf=String(g(j-1,B+"step.underway.swing.foot"));const sw=lf.includes("left")?"left":"right";const be=sw==="left"?"right":"left";
let lsw=0,lbe=0;for(let k=j;k<Math.min(end,j+4);k++){lsw+=Number(g(k,B+"reading.ends.foot."+sw+".load"));lbe+=Number(g(k,B+"reading.ends.foot."+be+".load"))}
const c=g(j,B+"reading.centre");const mb=g(j,B+"reading.ends.foot."+be+".middle"),ms=g(j,B+"reading.ends.foot."+sw+".middle");
L.push({id:id.slice(0,8)+"/"+K,fall:d>=0&&d>j&&d-j<180,bearerLands:lbe>lsw,flight:(j-lift)/120,swAhead:((ms.x-c.x)*v.x+(ms.z-c.z)*v.z)/s,swY:ms.y,beAhead:((mb.x-c.x)*v.x+(mb.z-c.z)*v.z)/s,t:(j-1800)/120,vy:v.y})}}}
console.log(L.filter(x=>x.swAhead<0.1).map(x=>x.id+" t "+x.t.toFixed(2)+" flight "+x.flight.toFixed(3)+" swing ahead "+x.swAhead.toFixed(2)+" up "+x.swY.toFixed(3)+" vy "+x.vy.toFixed(2)).join("\n"));
const show=(n,a)=>{const m=q=>a.reduce((s,x)=>s+x[q],0)/a.length;console.log(n.padEnd(22),"n",String(a.length).padStart(5),"falls<1.5s",a.filter(x=>x.fall).length,"flight",m("flight").toFixed(3),"swing foot ahead",m("swAhead").toFixed(3),"up",m("swY").toFixed(3),"bearer ahead",m("beAhead").toFixed(3),"vy",m("vy").toFixed(2))};
show("bearer comes down",L.filter(x=>x.bearerLands));show("swing foot lands",L.filter(x=>!x.bearerLands));
const runs={};for(const x of L){(runs[x.id]??={n:0,fell:false});if(x.bearerLands)runs[x.id].n++}
console.log("bearer-re-landing events per run among falling runs:",L.filter(x=>x.bearerLands&&x.fall).map(x=>x.id+"@"+x.t.toFixed(2)).join(" "));

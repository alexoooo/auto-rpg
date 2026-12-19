const path=require("path");const B="body.mind.layers.motor.balance.";const [file,want]=process.argv.slice(2);const A=require(path.resolve(file));
for(const [id,t] of Object.entries(A)){if(want&&!id.startsWith(want))continue;const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
const d=R.findIndex(r=>String(r[ix("body.mind.layers.view.down")])==="true");const end=d>=0?d:1800;const out=[];
for(let j=361;j<end;j++){const f0=g(j-1,B+"step.underway.flown"),f1=g(j,B+"step.underway.flown");if(f0!==true||f1===true)continue;
const v=g(j,B+"reading.velocity");const s=Math.hypot(v.x,v.z);if(s<2.6)continue;const c=g(j,B+"reading.centre");
const ends=["left","right"].map(side=>{const m=g(j,B+"reading.ends.foot."+side+".middle");return{side,load:Number(g(j,B+"reading.ends.foot."+side+".load")),a:((m.x-c.x)*v.x+(m.z-c.z)*v.z)/s,y:m.y}});
const lf=g(j,B+"step.underway.swing.foot");const sw=String(lf).includes("left")?ends[0]:ends[1];const other=sw===ends[0]?ends[1]:ends[0];
out.push(((j-1800)/120).toFixed(2)+" "+sw.side[0]+(sw.a).toFixed(2)+"/"+other.side[0]+other.a.toFixed(2)+(other.load>sw.load?"!":""))}
console.log(id.slice(0,8),d>=0?"FELL "+((d-1800)/120).toFixed(2):"",out.slice(-14).join("  "))}

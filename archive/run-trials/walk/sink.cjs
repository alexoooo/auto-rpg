const path=require("path");const B="body.mind.layers.motor.balance.";const rows=[];const name=process.argv[2]||"l22";
for(let K=0;K<5;K++){const A=require(path.resolve(".tmp/walk/r5-"+name+"-"+K+".json"));
for(const [id,t] of Object.entries(A)){const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;const g=(j,p)=>{const v=R[j][ix(p)];try{return JSON.parse(v)}catch{return v}};
const d=R.findIndex(r=>String(r[ix("body.mind.layers.view.down")])==="true");if(d>=0&&d<1860)continue;const end=d>=0?d:1960;
let minh=9,minvy=9,minvyAt=0;for(let j=1800;j<Math.min(end,1960);j++){const c=g(j,B+"reading.centre"),v=g(j,B+"reading.velocity");if(c.y<minh)minh=c.y;if(v.y<minvy){minvy=v.y;minvyAt=j}}
rows.push({id:id.slice(0,8)+"/"+K,fell:d>=0,minh,minvy,at:(minvyAt-1800)/120})}}
rows.sort((a,b)=>a.minh-b.minh);console.log("lowest centre in the first 1.33 s of the stop,",rows.length,"stops:");rows.slice(0,12).forEach(r=>console.log(" ",r.id,r.fell?"FELL":"    ","minh",r.minh.toFixed(3),"min vy",r.minvy.toFixed(2),"at",r.at.toFixed(2)));
rows.sort((a,b)=>a.minvy-b.minvy);console.log("fastest sinking:");rows.slice(0,10).forEach(r=>console.log(" ",r.id,r.fell?"FELL":"    ","min vy",r.minvy.toFixed(2),"at",r.at.toFixed(2),"minh",r.minh.toFixed(3)));

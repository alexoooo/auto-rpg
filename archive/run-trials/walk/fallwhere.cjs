// Each trial's first fall: in the start (before reaching 0.9 of the peak), at speed, or after the stop's order; the speed
// at its last flying contact before going down, the peak speed before it.
const B="body.mind.layers.motor.balance.";const all=require(require("path").resolve(process.argv[2]));const out=[];
for(const [name,t] of Object.entries(all)){const ix=q=>t.paths.indexOf(q)+1;const R=t.rows;
const P=(r,q)=>{let v=r[ix(q)];if(typeof v==="string"&&(v[0]==="{"||v[0]==="["))try{v=JSON.parse(v)}catch{return v}return v};
let go=null,stop=null,down=null,peak=0,sp=[];
for(let i=1;i<R.length;i++){const r=R[i];const m=P(r,"script.orders.move");if(go===null&&m&&!P(R[i-1],"script.orders.move"))go=r[0];
if(go!==null&&stop===null&&!m&&P(R[i-1],"script.orders.move"))stop=r[0];const v=P(r,B+"reading.velocity");const s=v&&typeof v==="object"?Math.hypot(v.x,v.z):0;sp.push([r[0],s]);
if(P(r,"body.mind.layers.view.down")){down=r[0];break}if(stop===null)peak=Math.max(peak,s)}
if(down===null)continue;const before=sp.filter(([t])=>t<down-0.3);const at=before.length?before[before.length-1][1]:0;
const phase=stop!==null&&down>stop?"stop":(at<0.9*peak||down-go<2.5?"start":"speed");
out.push({name:name.slice(0,8),phase,since:+(down-(phase==="stop"?stop:go)).toFixed(2),at:+at.toFixed(2),peak:+peak.toFixed(2)})}
out.sort((a,b)=>a.phase.localeCompare(b.phase)||a.since-b.since);for(const o of out)console.log(o.phase.padEnd(6),o.name,"t+"+o.since,"speed",o.at,"peak",o.peak);
const c={};for(const o of out)c[o.phase]=(c[o.phase]??0)+1;console.log(Object.keys(all).length,"trials",out.length,"down",JSON.stringify(c));

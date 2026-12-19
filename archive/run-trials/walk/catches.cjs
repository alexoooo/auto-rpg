const T=JSON.parse(require("fs").readFileSync(process.argv[2])); const p=x=>typeof x==="string"?JSON.parse(x):x;
const deg=x=>(x*180/Math.PI).toFixed(0); const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
for (const [n,t] of Object.entries(T)) { const ix=s=>1+t.paths.findIndex(x=>x.endsWith(s)); const rows=t.rows.filter(r=>r[0]>=15);
 const hb=rows.find(r=>!r[ix("running")]); const v0=p(hb[ix("reading.velocity")]); const H=Math.atan2(v0.x,v0.z);
 const fx=Math.sin(H),fz=Math.cos(H),rx=Math.cos(H),rz=-Math.sin(H);
 console.log(`== ${n}: hand back ${(hb[0]-15).toFixed(2)} s at ${Math.hypot(v0.x,v0.z).toFixed(2)} m/s, heading ${deg(H)}, pelvis ${deg(wrap(hb[ix("reading.facing")]-H))} off`);
 let last=null;
 for (const r of rows) { if (r[0]<hb[0]) continue; const ph=r[ix("underway.phase")], who=r[ix("underway.whose")];
  const key=who+" "+ph+" "+r[ix("swing.foot")];
  if (key!==last) { last=key; if (ph!=="swing" && ph!=="stand") continue;
   const c=p(r[ix("reading.centre")]), v=p(r[ix("reading.velocity")]); const L=p(r[ix("left.middle")]),R=p(r[ix("right.middle")]);
   const foot=r[ix("swing.foot")]; const bearer = foot && foot.includes("left") ? R : L; const to=p(r[ix("swing.to")]);
   const g=Math.min(L.y,R.y); const w=Math.sqrt(9.81/Math.max(0.3,c.y-g)); const xi={x:c.x+v.x/w,z:c.z+v.z/w};
   const rel=(a)=>`${((a.x-bearer.x)*fx+(a.z-bearer.z)*fz).toFixed(2)}/${((a.x-bearer.x)*rx+(a.z-bearer.z)*rz).toFixed(2)}`;
   const q=p(r[ix("root.rotation")]); const [x,y,z,ww]=Array.isArray(q)?q:[q.x,q.y,q.z,q.w]; const upx=2*(x*y-ww*z), upy=1-2*(x*x+z*z), upz=2*(y*z+ww*x); const pitch=Math.atan2(upx*fx+upz*fz,upy);
   const asked=r[ix("step.facing")];
   console.log(`${(r[0]-15).toFixed(2)} ${who} ${ph} ${foot??""} v ${Math.hypot(v.x,v.z).toFixed(2)} | xi ${rel(xi)} | to ${to?rel({x:to[0],z:to[1]}):"-"} | pelvis ${deg(wrap(r[ix("reading.facing")]-H))} asked ${asked==null?"-":deg(wrap(asked-H))} | hipRot L ${(+r[ix("hip.left internal rotation")]).toFixed(2)} R ${(+r[ix("hip.right internal rotation")]).toFixed(2)} | pitch ${deg(pitch)}`); } } }

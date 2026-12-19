// node start-read.cjs <probe> <trial> [heading]: the start from the order to run, every 0.1 s, until down or 2.2 s.
const [probe, trial, hArg] = process.argv.slice(2);
const T = require(`C:/Users/ostro/RustroverProjects/auto-rpg/.tmp/hub/man-run-balance-mxp5uul1/${probe}/trace.json`)[trial];
const p = x => { if (typeof x !== "string") return x; try { return JSON.parse(x); } catch { return x; } }; const ix = s => 1 + T.paths.findIndex(x => x.endsWith(s));
const rows = T.rows; const at = (r, s) => p(r[ix(s)]);
const i0 = rows.findIndex(r => at(r, "choice.gait") === 2 || at(r, "underway.phase") !== "stand"); const t0 = rows[i0][0];
const rot = (q, v) => { const { x, y, z, w } = q; const ix_ = w*v[0] + y*v[2] - z*v[1], iy = w*v[1] + z*v[0] - x*v[2], iz = w*v[2] + x*v[1] - y*v[0], iw = -x*v[0] - y*v[1] - z*v[2];
  return [ix_*w + iw*-x + iy*-z - iz*-y, iy*w + iw*-y + iz*-x - ix_*-z, iz*w + iw*-z + ix_*-y - iy*-x]; };
const inv = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const end = rows.findIndex((r, i) => i > i0 && (at(r, "view.down") === true || r[0] > t0 + 2.2)); const last = end < 0 ? rows.length - 1 : end;
const c0 = at(rows[i0], "reading.centre"), c1 = at(rows[Math.min(last, i0 + 90)], "reading.centre");
const H = hArg !== undefined ? +hArg : Math.atan2(c1.x - c0.x, c1.z - c0.z); const fw = [Math.sin(H), 0, Math.cos(H)], rt = [Math.cos(H), 0, -Math.sin(H)];
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; const D = x => (x * 180 / Math.PI).toFixed(0).padStart(4);
const axisOf = s => { const q = at(rows[i0], s); return rot(inv(q), [0, 1, 0]); }; const up = { pelvis: axisOf("root.rotation"), trunk: axisOf("upperTrunk.rotation") };
const tilt = (r, s, k) => { const d = rot(at(r, s), up[k]); return [Math.atan2(dot(d, fw), d[1]), Math.atan2(dot(d, rt), d[1])]; };
console.log(`== ${probe} ${trial}: order at ${t0.toFixed(2)} s, heading ${D(H)} deg${end >= 0 && at(rows[end], "view.down") ? `, down at +${(rows[end][0]-t0).toFixed(2)} s` : ""}`);
console.log(" +t  gait run phase  who   foot | centre-mid along/across | capture-mid a/x | plan-centre a | pelvis pitch/roll/yaw | trunk pitch/roll");
let lastStep = null, lastPrint = -1;
for (let i = i0; i <= last; i++) {
  const r = rows[i]; const t = r[0] - t0; const ph = at(r, "underway.phase"), foot = at(r, "swing.foot");
  const L = at(r, "left.middle"), R = at(r, "right.middle"), c = at(r, "reading.centre"), v = at(r, "reading.velocity"), pl = at(r, "plan.at");
  const key = ph + " " + foot;
  if (lastStep && lastStep.ph === "swing" && key !== lastStep.key) { const f = lastStep.foot.includes("left") ? L : R, to = lastStep.to;
    if (to) console.log(`       landed ${lastStep.foot} off its aim along ${((f.x-to[0])*fw[0]+(f.z-to[1])*fw[2]).toFixed(3)} across ${((f.x-to[0])*rt[0]+(f.z-to[1])*rt[2]).toFixed(3)} m`); }
  if (key !== lastStep?.key) lastStep = { key, ph, foot: foot ?? "", to: at(r, "swing.to") };
  if (t - lastPrint < 0.099 && i !== last) continue; lastPrint = t;
  const m = [(L.x + R.x) / 2, 0, (L.z + R.z) / 2]; const g = Math.min(L.y, R.y); const w = Math.sqrt(9.81 / Math.max(0.3, c.y - g));
  const rel = (x, z) => `${((x-m[0])*fw[0]+(z-m[2])*fw[2]).toFixed(3)}/${((x-m[0])*rt[0]+(z-m[2])*rt[2]).toFixed(3)}`;
  const [pp, pr] = tilt(r, "root.rotation", "pelvis"), [tp, tr] = tilt(r, "upperTrunk.rotation", "trunk");
  const yaw = Math.atan2(Math.sin(at(r, "reading.facing") - H), Math.cos(at(r, "reading.facing") - H));
  console.log(`${t.toFixed(2).padStart(5)} g${at(r,"choice.gait")} ${at(r,"running")?"R":"-"} ${String(ph).padEnd(6)} ${String(at(r,"underway.whose")).padEnd(5)} ${(foot??"").replace("foot.","").padEnd(5)} | ${rel(c.x,c.z).padStart(13)} | ${rel(c.x+v.x/w,c.z+v.z/w).padStart(13)} | ${((pl.x-c.x)*fw[0]+(pl.z-c.z)*fw[2]).toFixed(3).padStart(6)} | ${D(pp)}${D(pr)}${D(yaw)} | ${D(tp)}${D(tr)}`);
}

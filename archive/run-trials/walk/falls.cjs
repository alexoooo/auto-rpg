// Each fallen trial of a trace: when, how fast, which way the trunk went, and its last stances (landing ahead of the centre,
// stance time, bounced: unloaded within 0.05 s of landing and loaded again), and the momentum at its last take-offs.
const B = "body.mind.layers.motor.balance.", V = "body.mind.layers.view.";
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
const all = require(require("path").resolve(process.argv[2]));
let fwd = 0, back = 0, side = 0, n = 0; const rows = [];
for (const [name, t] of Object.entries(all)) {
  const ix = (q) => t.paths.indexOf(q) + 1; const P = (r, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) v = JSON.parse(v); return v; };
  let fall = -1;
  for (let i = 0; i < t.rows.length; i++) { const r = t.rows[i]; if (r[0] < 1) continue; const c = P(r, B + "reading.centre"); const u = axis(P(r, V + "segments.lowerTrunk.rotation"));
    if (c.y < 0.6 || Math.atan2(Math.hypot(u[0], u[2]), Math.abs(u[1])) > 45 / 57.3) { fall = i; break; } }
  if (fall < 0) continue; n++;
  const r = t.rows[fall]; const v0 = P(t.rows[Math.max(0, fall - 120)], B + "reading.velocity"); const sp = Math.hypot(v0.x, v0.z);
  const u = axis(P(r, V + "segments.lowerTrunk.rotation")); const along = (u[0] * v0.x + u[2] * v0.z) / sp; const across = Math.abs(u[0] * v0.z - u[2] * v0.x) / sp;
  const way = across > Math.abs(along) ? "side" : along < 0 ? "forward" : "back"; // trunk up axis leaning against v: its top goes forward when -u along? checked below
  if (way === "side") side++; else if (way === "forward") fwd++; else back++;
  // stances in the 1.5 s before
  const load = (q, sd) => (P(t.rows[q], B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  const st = [];
  for (const sd of ["left", "right"]) for (let q = Math.max(1, fall - 360); q < fall; q++) if (load(q, sd) && !load(q - 1, sd)) {
    let e = q; while (e < fall && load(e, sd)) e++; const c = P(t.rows[q], B + "reading.centre"); const m = P(t.rows[q], B + "reading.ends.foot." + sd + ".middle"); const vv = P(t.rows[q], B + "reading.velocity"); const s2 = Math.hypot(vv.x, vv.z);
    let again = e; while (again < fall && !load(again, sd)) again++;
    st.push({ at: t.rows[q][0], T: t.rows[e][0] - t.rows[q][0], ahead: ((m.x - c.x) * vv.x + (m.z - c.z) * vv.z) / s2, sp: s2, bounce: t.rows[e][0] - t.rows[q][0] < 0.05 && again - e < 12 }); }
  st.sort((a, b) => a.at - b.at);
  rows.push(`${name} t ${r[0].toFixed(2)} speed ${sp.toFixed(2)} ${way} | ` + st.slice(-5).map((s) => `${s.T.toFixed(2)}s ${s.ahead.toFixed(2)}m ${s.sp.toFixed(1)}${s.bounce ? " B" : ""}`).join(" ; "));
}
console.log(`fell ${n} of ${Object.keys(all).length}: trunk ${fwd} one way, ${back} the other, ${side} to the side`); console.log(rows.join("\n"));

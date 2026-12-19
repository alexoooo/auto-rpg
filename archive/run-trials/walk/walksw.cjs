// Each swing after a stop's order: running or walking, its seconds and lift, the body's speed and height as it begins, and
// the swing foot's lowest middle height through its middle third.
const B = "body.mind.layers.motor.balance.";
const [file, ...names] = process.argv.slice(2); const all = require(require("path").resolve(file));
for (const name of names.length ? names : Object.keys(all).slice(0, 4)) { const t = all[name];
  const ix = (q) => t.paths.indexOf(q) + 1; const raw = (r, q) => r[ix(q)]; const P = (r, q) => { const v = raw(r, q); return typeof v === "string" && (v[0] === "{" || v[0] === "[") ? JSON.parse(v) : v; };
  let t0 = null; const sw = []; let cur = null;
  for (let i = 1; i < t.rows.length; i++) { const r = t.rows[i];
    if (t0 === null && P(t.rows[i - 1], "script.orders.move") && !P(r, "script.orders.move") && r[0] > 5) t0 = r[0];
    if (t0 === null) continue; const s = String(raw(r, B + "step.underway.swing") ?? ""); const foot = (s.match(/"foot":"([^"]+)"/) ?? [])[1];
    if (foot !== cur?.foot) { if (cur) sw.push(cur); const v = P(r, B + "reading.velocity"); const c = P(r, B + "reading.centre");
      cur = { s, at: r[0] - t0, foot, T: +(s.match(/"seconds":([0-9.e-]+)/) ?? [])[1], lift: +(s.match(/"lift":([0-9.e-]+)/) ?? [])[1], fly: s.includes('"flies"'), v: Math.hypot(v.x, v.z), y: c.y, run: !!P(r, B + "step.running"), hs: [] }; }
    if (cur && foot) { const m = P(r, B + "reading.ends." + foot.replace("foot.", "foot.") + ".middle"); if (m) cur.hs.push([r[0] - t0, m.y]); } }
  console.log("== " + name);
  for (const w of sw.slice(0, 24)) { if (!w.foot) continue; const a = w.at + w.T / 3, b = w.at + 2 * w.T / 3; const mid = w.hs.filter(([q]) => q >= a && q <= b).map(([, y]) => y);
    console.log(`${w.at.toFixed(2)} ${w.fly ? "fly " : "walk"} T ${w.T.toFixed(2)} lift ${w.lift.toFixed(3)} v ${w.v.toFixed(2)} y ${w.y.toFixed(2)} mid least ${mid.length ? Math.min(...mid).toFixed(3) : "-"}`); } }

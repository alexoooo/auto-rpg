// The guide's added marks: the swing hip's flexion at the other foot's landing and its peak over the swing; the trunk's
// lean change through each stance and each flight. Contact on the sole's lowest point, as stance-table.
const footLow = (f) => { const { x, y, z, w } = f.rotation; const ay = 2 * (y * z + w * x); return f.position.y + Math.min(0.2 * ay, -0.08 * ay); };
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 1.5), hi = +(process.argv[4] ?? 3.5);
const V = "body.mind.layers.view", D = 57.2958;
const axisUp = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };

const atLand = [], peak = [], dStance = [], dFlight = [];
for (const t of Object.values(all)) {
  const ix = (p) => t.paths.indexOf(p) + 1; const P = (r, p) => { const v = r[ix(p)]; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return v; } };
  const rows = t.rows.map((r) => ({ t: r[0], hip: P(r, V + ".segments.lowerTrunk.position"), q: P(r, V + ".segments.lowerTrunk.rotation"), L: P(r, V + ".segments.foot.left"), R: P(r, V + ".segments.foot.right"),
    hL: P(r, V + ".angles.hip.left flexion") * D, hR: P(r, V + ".angles.hip.right flexion") * D })).filter((x) => x.hip && x.q && x.L?.position && x.R?.position);
  if (!rows.length) continue;
  const floor = {}; for (const s of ["L", "R"]) { const ys = rows.map((r) => footLow(r[s])).sort((a, b) => a - b); floor[s] = ys[Math.floor(ys.length * 0.05)]; }
  const on = (r, s) => footLow(r[s]) < floor[s] + 0.02;
  const pitch = (r) => { const j = Math.max(rows.indexOf(r) - 6, 0); const dx = r.hip.x - rows[j].hip.x, dz = r.hip.z - rows[j].hip.z, n = Math.hypot(dx, dz) || 1;
    const u = axisUp(r.q); return Math.atan2(u[0] * dx / n + u[2] * dz / n, Math.abs(u[1])) * D * (u[1] < 0 ? -1 : 1); };
  const speed = (i) => { const j = Math.max(i - 6, 0); return Math.hypot(rows[i].hip.x - rows[j].hip.x, rows[i].hip.z - rows[j].hip.z) / (rows[i].t - rows[j].t || 1); };
  for (let i = 1; i < rows.length; i++) {
    for (const s of ["L", "R"]) {
      const o = s === "L" ? "R" : "L";
      // the other foot lands while this one is off the ground
      if (on(rows[i], o) && !on(rows[i - 1], o) && !on(rows[i], s)) {
        const sp = speed(i); if (sp < lo || sp > hi) continue;
        atLand.push(rows[i]["h" + s]);
        let a = i; while (a > 0 && !on(rows[a - 1], s)) a--; let b = i; while (b + 1 < rows.length && !on(rows[b + 1], s)) b++;
        if (a > 0 && b + 1 < rows.length) peak.push(Math.max(...rows.slice(a, b + 1).map((r) => r["h" + s])));
      }
    }
    const any = (r) => on(r, "L") || on(r, "R");
    if (any(rows[i]) && !any(rows[i - 1])) { let a = i - 1; while (a > 0 && !any(rows[a - 1])) a--; const sp = speed(i);
      if (sp >= lo && sp <= hi && rows[i].t - rows[a].t < 0.3) dFlight.push(pitch(rows[i]) - pitch(rows[a])); }
    if (!any(rows[i]) && any(rows[i - 1])) { let a = i - 1; while (a > 0 && any(rows[a - 1])) a--; const sp = speed(i);
      if (sp >= lo && sp <= hi && rows[i].t - rows[a].t < 0.4) dStance.push(pitch(rows[i]) - pitch(rows[a])); }
  }
}
const m = (a) => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) + " (" + a.length + ")" : "-";
console.log("swing hip flexion at the other's landing", m(atLand), "| peak", m(peak), "| trunk lean change, stance", m(dStance), "flight", m(dFlight), "(+ fwd)");

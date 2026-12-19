// Flight, stance and each foot's time off the ground, cut by the ground's touch (BalanceReading.ends.touching), at lo-hi m/s.
const path = require("path"); const all = require(path.resolve(process.argv[2])); const lo = +(process.argv[3] ?? 2), hi = +(process.argv[4] ?? 3.5);
const out = { fl: [], st: [], sw: [] }; const R = "body.mind.layers.motor.balance.reading.";
for (const t of Object.values(all)) {
  const ix = (q) => t.paths.indexOf(q) + 1;
  const touch = (r, f) => { const v = r[ix(R + "ends." + f + ".touching")]; return typeof v === "boolean" ? v : null; };
  const rows = t.rows.map((r) => ({ t: r[0], L: touch(r, "foot.left"), R: touch(r, "foot.right"), v: JSON.parse(r[ix(R + "velocity")] || "null") })).filter((r) => r.L !== null && r.R !== null && r.v);
  if (!rows.length) { console.log("no touching for both feet in the traced string"); continue; }
  const sp = (r) => Math.hypot(r.v.x, r.v.z); const dt = rows[1].t - rows[0].t;
  const kind = (r) => (r.L || r.R ? "st" : "fl");
  for (let i = 0; i < rows.length;) { const k = kind(rows[i]); let j = i; while (j + 1 < rows.length && kind(rows[j + 1]) === k) j++;
    const d = rows[j].t - rows[i].t + dt; const s = sp(rows[i]); if (s >= lo && s <= hi && i > 0 && j < rows.length - 1 && d < 0.4) out[k].push(d); i = j + 1; }
  for (const f of ["L", "R"]) for (let a = 0; a < rows.length;) { if (rows[a][f]) { a++; continue; } let b = a; while (b + 1 < rows.length && !rows[b + 1][f]) b++;
    const d = rows[b].t - rows[a].t + dt; if (a > 0 && b < rows.length - 1 && sp(rows[a]) >= lo && sp(rows[a]) <= hi && d < 0.8) out.sw.push(d); a = b + 1; }
}
const m = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(3) + " (" + a.length + ")" : "-");
console.log("by the ground's touch, " + lo + "-" + hi + " m/s: flight", m(out.fl), "| stance (any foot down)", m(out.st), "| a foot off the ground", m(out.sw));

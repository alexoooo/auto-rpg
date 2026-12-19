// Each running landing while the move order holds (a foot's load rising past 0.33): whether it bounced (unloaded within 0.05 s
// and loaded again within 0.2 s), the state at touchdown [speed, sole's speed down relative to the centre, knee bend deg, landing
// ahead m, centre height, vy], its step's dithers, and whether the trial went down within 1 s. JSON lines to stdout.
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const yAxis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
for (const f of process.argv.slice(2)) { const all = require(require("path").resolve(f));
  for (const [name, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
    const load = (r, sd) => P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0;
    let go = null, stop = Infinity, down = Infinity;
    for (let i = 1; i < rows.length; i++) { const m = P(rows[i], ix, "script.orders.move"), m0 = P(rows[i - 1], ix, "script.orders.move");
      if (go === null && m && !m0) go = rows[i][0]; if (go !== null && stop === Infinity && m0 && !m) stop = rows[i][0];
      if (down === Infinity && P(rows[i], ix, V + "down")) down = rows[i][0]; }
    if (go === null) continue;
    for (let j = 1; j < rows.length && rows[j][0] < Math.min(stop, down); j++) for (const sd of ["left", "right"]) {
      if (!(load(rows[j - 1], sd) <= 0.33 && load(rows[j], sd) > 0.33) || !P(rows[j], ix, B + "step.running")) continue;
      const v = P(rows[j], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < 2) continue; const c = P(rows[j], ix, B + "reading.centre");
      const m = P(rows[j], ix, B + "reading.ends.foot." + sd + ".middle"); const m0 = P(rows[j - 1], ix, B + "reading.ends.foot." + sd + ".middle");
      const soleDown = -((m.y - m0.y) / (rows[j][0] - rows[j - 1][0]) - v.y);
      const th = P(rows[j], ix, V + "segments.thigh." + sd + ".rotation"), sh = P(rows[j], ix, V + "segments.shank." + sd + ".rotation");
      let knee = NaN; if (th && sh) { const a = yAxis(th), b = yAxis(sh); knee = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 57.3; }
      const ahead = ((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp;
      let q = j; while (q < rows.length && load(rows[q], sd) > 0.33) q++;
      const short = q < rows.length && rows[q][0] - rows[j][0] <= 0.05; let again = false;
      if (short) for (let w = q; w < rows.length && rows[w][0] - rows[q][0] <= 0.2; w++) if (load(rows[w], sd) > 0.33) { again = true; break; }
      const dA = Number(P(rows[j - 1], ix, B + "plan.dA") ?? NaN); const dS = P(rows[j + 1] ?? rows[j], ix, B + "plan.dS");
      const dH = P(rows[j - 1], ix, B + "plan.dH");
      process.stdout.write(JSON.stringify({ trial: name.slice(0, 8), t: +(rows[j][0] - go).toFixed(3), td: [sp, soleDown, knee, ahead, c.y, v.y],
        d: Array.isArray(dH) ? dH : [dA, ...(Array.isArray(dS) ? dS : [NaN, NaN, NaN, NaN])], bounced: short && again, down: down - rows[j][0] < 1 }) + "\n"); } } }

// Flying take-off to take-off steps from diag traces: the state at each take-off s = [speed, height, vy, pitch L, lean deg],
// the choices of the step after it u = [landing ahead m, stance s, push asked along m/s^2, up m/s^2, pressure along m], and the
// next take-off's state. Writes JSON lines {f, s, u, n} to stdout.
const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const axis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
for (const f of process.argv.slice(2)) { const all = require(require("path").resolve(f)); const tag = f.split("-").pop().replace(".json", "");
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
    const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
    let t0 = Infinity; for (let i = 1; i < rows.length; i++) { const m = P(rows[i], ix, "script.orders.move"), m0 = P(rows[i - 1], ix, "script.orders.move"); if (m0 && !m && rows[i][0] > 5) { t0 = rows[i][0]; break; } }
    const kf = rows.findIndex((r) => r[0] > 2 && P(r, ix, B + "reading.centre").y < 0.6); const end = kf < 0 ? rows.length : kf;
    const state = (i) => { const r = rows[i]; const v = P(r, ix, B + "reading.velocity"); const c = P(r, ix, B + "reading.centre"); const sp = Math.hypot(v.x, v.z);
      const g = String(P(r, ix, B + "reading.groups") ?? "").split("|").map(Number); if (g.length < 4) return null;
      const seg = P(r, ix, "body.mind.layers.view.segments.lowerTrunk"); if (!seg?.rotation) return null; const a = axis(seg.rotation);
      return [sp, c.y, v.y, g[0] + g[1] + g[2] + g[3], Math.atan2(-(a[0] * v.x / sp + a[2] * v.z / sp), -a[1]) * 57.3 + 6.6]; };
    // take-offs: a foot unloads leaving neither loaded, running
    const offs = [];
    for (let i = 1; i < end; i++) for (const sd of ["left", "right"]) { const ot = sd === "left" ? "right" : "left";
      if (on(rows[i - 1], sd) && !on(rows[i], sd) && !on(rows[i], ot) && P(rows[i], ix, B + "step.running") && P(rows[i], ix, B + "reading.centre").y > 0.75) offs.push([i, ot]); }
    for (let k = 0; k + 1 < offs.length; k++) { const [i, next] = offs[k]; const [i2] = offs[k + 1]; if (rows[i2][0] - rows[i][0] > 0.5 || rows[i][0] < t0) continue;
      // the landing of `next` between them, its stance
      let j = i; while (j < i2 && !on(rows[j], next)) j++; if (j >= i2) continue;
      const s = state(i), s2 = state(i2); if (!s || !s2 || s[0] < 1.5) continue;
      const v = P(rows[j], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); const c = P(rows[j], ix, B + "reading.centre"); const m = P(rows[j], ix, B + "reading.ends.foot." + next + ".middle");
      const ahead = ((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp; const T = rows[i2][0] - rows[j][0];
      let al = 0, up = 0, cp = 0, n = 0, nc = 0;
      for (let q = j; q < i2; q++) { const d = P(rows[q], ix, B + "plan.dbg"); if (Array.isArray(d) && d.length === 4) { al += d[0]; up += d[3]; n++; }
        const cop = P(rows[q], ix, B + "reading.shortfall.cop"); const mm = P(rows[q], ix, B + "reading.ends.foot." + next + ".middle");
        if (cop && typeof cop === "object" && cop.x !== undefined && mm) { cp += ((cop.x - mm.x) * v.x + (cop.z - mm.z) * v.z) / sp; nc++; } }
      if (!n) continue;
      const dA = Number(P(rows[Math.max(j - 1, 0)], ix, B + "plan.dA") ?? NaN); let dl = 0, dt = 0, dp = 0, dq = 0, nd = 0;
      for (let q = j; q < i2; q++) { const d = P(rows[q], ix, B + "plan.dS"); if (Array.isArray(d)) { dl += d[0]; dt += d[1]; dp += d[2] ?? 0; dq += d[3] ?? 0; nd++; } }
      const dith = [dA, nd ? dl / nd : NaN, nd ? dt / nd : NaN, nd ? dp / nd : NaN, nd ? dq / nd : NaN];
      process.stdout.write(JSON.stringify({ f: tag, s, u: [ahead, T, al / n, up / n, nc ? cp / nc : NaN], d: dith, n: s2, t: rows[i][0] - t0 }) + "\n"); } } }

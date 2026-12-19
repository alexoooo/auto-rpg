// The fast row's flying steps, take-off to take-off, while the move order holds: s = [speed, height, vy, pitch L, lean deg] at the
// take-off, d the step's dithers [ahead, lever, spring s, thrust, lead s], n the next take-off's state; and of the landing between:
// td = [sole's speed down relative to the centre m/s, the knee's bend deg, the landing ahead m], bounced (unloaded within 0.05 s of
// loading and loaded again before the next take-off), down (the trial down within 1 s of the step's start). JSON lines to stdout.
const B = "body.mind.layers.motor.balance."; const V = "body.mind.layers.view.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const yAxis = (q) => { const { x, y, z, w } = q; return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)]; };
for (const f of process.argv.slice(2)) { const all = require(require("path").resolve(f)); const tag = f.split("-").pop().replace(".json", "");
  for (const [name, t] of Object.entries(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
    const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
    let go = null, stop = Infinity, down = Infinity;
    for (let i = 1; i < rows.length; i++) { const m = P(rows[i], ix, "script.orders.move"), m0 = P(rows[i - 1], ix, "script.orders.move");
      if (go === null && m && !m0) go = rows[i][0]; if (go !== null && stop === Infinity && m0 && !m) stop = rows[i][0];
      if (down === Infinity && P(rows[i], ix, V + "down")) down = rows[i][0]; }
    if (go === null) continue;
    const state = (i) => { const r = rows[i]; const v = P(r, ix, B + "reading.velocity"); const c = P(r, ix, B + "reading.centre"); const sp = Math.hypot(v.x, v.z);
      const g = String(P(r, ix, B + "reading.groups") ?? "").split("|").map(Number); if (g.length < 4) return null;
      const seg = P(r, ix, V + "segments.lowerTrunk"); if (!seg?.rotation) return null; const a = yAxis(seg.rotation);
      return [sp, c.y, v.y, g[0] + g[1] + g[2] + g[3], Math.atan2(-(a[0] * v.x / sp + a[2] * v.z / sp), -a[1]) * 57.3 + 6.6]; };
    const offs = [];
    for (let i = 1; i < rows.length && rows[i][0] < down; i++) if (rows[i][0] >= stop) for (const sd of ["left", "right"]) { const ot = sd === "left" ? "right" : "left";
      if (on(rows[i - 1], sd) && !on(rows[i], sd) && !on(rows[i], ot) && P(rows[i], ix, B + "step.running") && P(rows[i], ix, B + "reading.centre").y > 0.75) offs.push([i, ot]); }
    for (let k = 0; k + 1 < offs.length; k++) { const [i, next] = offs[k]; const [i2] = offs[k + 1]; if (rows[i2][0] - rows[i][0] > 0.6) continue;
      let j = i; while (j < i2 && !on(rows[j], next)) j++; if (j >= i2 || j < 1) continue;
      const s = state(i), s2 = state(i2); if (!s || !s2 || s[0] < 2) continue;
      const v = P(rows[j], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); const c = P(rows[j], ix, B + "reading.centre");
      const m = P(rows[j], ix, B + "reading.ends.foot." + next + ".middle"); const m0 = P(rows[j - 1], ix, B + "reading.ends.foot." + next + ".middle");
      const dt = rows[j][0] - rows[j - 1][0]; const soleDown = -((m.y - m0.y) / dt - v.y);
      const th = P(rows[j], ix, V + "segments.thigh." + next + ".rotation"), sh = P(rows[j], ix, V + "segments.shank." + next + ".rotation");
      let knee = NaN; if (th && sh) { const a = yAxis(th), b = yAxis(sh); knee = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 57.3; }
      const ahead = ((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp;
      let q = j; while (q < i2 && on(rows[q], next)) q++; const unloadedSoon = q < i2 && rows[q][0] - rows[j][0] <= 0.05;
      let back = false; for (let w = q; w < i2; w++) if (on(rows[w], next)) { back = true; break; }
      const dA = Number(P(rows[Math.max(j - 1, 0)], ix, B + "plan.dA") ?? NaN); let dl = 0, dT = 0, dp = 0, dq = 0, nd = 0;
      for (let w = j; w < i2; w++) { const d = P(rows[w], ix, B + "plan.dS"); if (Array.isArray(d)) { dl += d[0]; dT += d[1]; dp += d[2] ?? 0; dq += d[3] ?? 0; nd++; } }
      process.stdout.write(JSON.stringify({ f: tag, trial: name.slice(0, 8), t: +(rows[i][0] - stop).toFixed(3), s, d: [dA, nd ? dl / nd : NaN, nd ? dT / nd : NaN, nd ? dp / nd : NaN, nd ? dq / nd : NaN],
        n: s2, dt: rows[i2][0] - rows[i][0], td: [soleDown, knee, ahead], bounced: unloadedSoon && back, down: down - rows[i][0] < 1 }) + "\n"); } } }

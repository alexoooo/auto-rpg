// Flying landings, bounced against held: the landing leg's knee and hip flexion deg, the sole's speed down and back
// relative to the centre, the heel's height over the toe's, the landing ahead of the centre, the body's vy; medians.
const all = require(require("path").resolve(process.argv[2])); const B = "body.mind.layers.motor.balance.";
const P = (r, ix, q) => { const i = ix(q); if (!i) return null; let v = r[i]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
const G = { bounced: [], held: [] };
for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows; const dt = rows[1][0] - rows[0][0];
  const on = (r, sd) => (P(r, ix, B + "reading.ends.foot." + sd + ".load") ?? 0) > 0.33;
  let kf = rows.findIndex((r) => r[0] > 2 && P(r, ix, B + "reading.centre").y < 0.6); const end = kf < 0 ? rows.length - 1 : kf;
  for (const [sd, ot] of [["left", "right"], ["right", "left"]]) for (let i = 2; i < end - 1; i++) { if (!on(rows[i], sd) || on(rows[i - 1], sd) || on(rows[i], ot)) continue;
    const v = P(rows[i - 1], ix, B + "reading.velocity"); const sp = Math.hypot(v.x, v.z); if (sp < 2 || !P(rows[i], ix, B + "step.running")) continue;
    let j = i; while (j + 1 < end && on(rows[j + 1], sd)) j++; let k = j + 1; while (k < end && !on(rows[k], sd) && !on(rows[k], ot)) k++;
    const bounced = (rows[j][0] - rows[i][0]) < 0.04 && k < end && on(rows[k], sd) && !on(rows[k], ot);
    const r0 = rows[i - 2], r1 = rows[i - 1]; const m0 = P(r0, ix, B + "reading.ends.foot." + sd + ".middle"); const m1 = P(r1, ix, B + "reading.ends.foot." + sd + ".middle");
    const c1 = P(r1, ix, B + "reading.centre"); const fx = v.x / sp, fz = v.z / sp;
    const svy = (m1.y - m0.y) / dt - v.y; const sfw = ((m1.x - m0.x) * fx + (m1.z - m0.z) * fz) / dt - sp;
    const legs = Object.fromEntries(String(P(r1, ix, B + "plan.legs") ?? "").split(";").map((p) => { const [n, x] = p.split(":"); return [n, (x ?? "").split("|").map(Number)]; }));
    const kn = legs["knee." + sd + " flexion"]?.[2]; const hp = legs["hip." + sd + " flexion"]?.[2];
    const ahead = ((m1.x - c1.x) * fx + (m1.z - c1.z) * fz);
    G[bounced ? "bounced" : "held"].push([kn, hp, svy, sfw, ahead, v.y, sp]); i = j; } }
const med = (xs) => { const s = xs.filter((x) => x !== undefined && !isNaN(x)).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
console.log("         n   knee   hip  sole-vy  sole-fwd  ahead  body-vy  speed");
for (const k of ["bounced", "held"]) { const x = G[k]; console.log(k.padEnd(8), String(x.length).padStart(3), [0, 1, 2, 3, 4, 5, 6].map((c) => med(x.map((y) => y[c])).toFixed(c < 2 ? 0 : 2).padStart(c < 2 ? 6 : 8)).join("")); }

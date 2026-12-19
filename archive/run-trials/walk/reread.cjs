// The three readings on the sound contact (`contact.cjs`): stance and flight by speed, the pitch momentum's gain by phase, the
// landing place's spread; and, beside each, what the raw `touching` flag would have said.
const { bears, P, B } = require("./contact.cjs");
const all = require(require("path").resolve(process.argv[2]));
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
const sd = (xs) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
for (const mode of ["load", "flag"]) {
  const gait = {}, phase = {}, lands = [];
  for (const t of Object.values(all)) { const ix = (q) => t.paths.indexOf(q) + 1; const rows = t.rows;
    const on = {}; for (const f of ["foot.left", "foot.right"]) on[f] = mode === "load" ? bears(t, f) : rows.map((r) => !!P(r, ix, B + "reading.ends." + f + ".touching"));
    for (let k = 1; k < rows.length; k++) { const c = P(rows[k - 1], ix, B + "reading.centre"); if (!c || c.y < 0.8) continue; const v = P(rows[k - 1], ix, B + "reading.velocity"), sp = Math.hypot(v.x, v.z); if (sp < 1.4) continue;
      const n = (on["foot.left"][k - 1] ? 1 : 0) + (on["foot.right"][k - 1] ? 1 : 0); const L1 = P(rows[k], ix, B + "reading.momentum"), L0 = P(rows[k - 1], ix, B + "reading.momentum");
      const x = (phase[["flight", "one sole", "both"][n]] ??= { dt: 0, dL: 0 }); x.dt += rows[k][0] - rows[k - 1][0]; x.dL += ((L1.x - L0.x) * v.z - (L1.z - L0.z) * v.x) / sp; }
    for (const [f, o] of [["foot.left", "foot.right"], ["foot.right", "foot.left"]]) for (let i = 1; i < rows.length; i++) { if (!on[f][i] || on[f][i - 1]) continue; let j = i; while (j + 1 < rows.length && on[f][j + 1]) j++;
      const c = P(rows[i], ix, B + "reading.centre"), v = P(rows[i], ix, B + "reading.velocity"), m = P(rows[i], ix, B + "reading.ends." + f + ".middle"), sp = Math.hypot(v.x, v.z);
      if (c.y < 0.8 || sp < 1.5 || !m) { i = j; continue; } const band = sp < 2 ? "1.5-2" : sp < 2.5 ? "2-2.5" : sp < 3.5 ? "2.5-3.5" : "3.5+";
      const flew = !on[o][i - 1]; // landed out of a flight
      let k = j + 1; while (k < rows.length && !on[o][k] && !on[f][k]) k++; const flight = k - (j + 1);
      const g = (gait[band] ??= { stance: [], flight: [], flew: 0, n: 0 }); g.n++; if (flew) g.flew++; g.stance.push(rows[j][0] - rows[i][0] + 1 / 120); if (k < rows.length) g.flight.push(flight / 120);
      if (flew) lands.push(((m.x - c.x) * v.x + (m.z - c.z) * v.z) / sp); i = j; } }
  console.log(`--- ${mode === "load" ? "the sound contact (load)" : "the raw touching flag"}`);
  for (const [b, g] of Object.entries(gait).sort()) console.log(`${b} m/s: ${g.n} stances, ${(100 * g.flew / g.n).toFixed(0)}% landed out of a flight; stance ${med(g.stance).toFixed(3)} s, flight ${med(g.flight).toFixed(3)} s`);
  const tot = Object.values(phase).reduce((a, x) => a + x.dt, 0);
  console.log("pitch gained (1.4+ m/s, upright): " + ["one sole", "both", "flight"].filter((k) => phase[k]).map((k) => `${k} ${(100 * phase[k].dt / tot).toFixed(0)}% of the time, ${(phase[k].dL / phase[k].dt).toFixed(1)}/s, ${phase[k].dL.toFixed(0)} in all`).join("; "));
  console.log(`landings out of a flight at 1.5+ m/s: ${lands.length}, ${med(lands).toFixed(3)} ahead, sd ${sd(lands).toFixed(3)}`);
}

// The one contact reading for every table: a sole bears from the step its ground force (`reading.ends.<foot>.load`) reaches
// ON of the body's weight, and stops after OFF_FRAMES steps in a row under OFF of it. bears(trial, foot) gives a boolean per row.
const B = "body.mind.layers.motor.balance.";
const WEIGHT = 79 * 9.81, ON = 0.05, OFF = 0.02, OFF_FRAMES = 3;
const P = (r, ix, q) => { let v = r[ix(q)]; if (typeof v === "string" && (v[0] === "{" || v[0] === "[")) { try { v = JSON.parse(v); } catch { v = null; } } return v; };
function bears(t, foot) {
  const ix = (q) => t.paths.indexOf(q) + 1; const k = ix(B + "reading.ends." + foot + ".load"); if (!k) throw new Error("no load path in the trace");
  const out = []; let on = false, under = 0;
  for (const r of t.rows) { const f = +r[k] || 0; if (!on && f >= ON * WEIGHT) { on = true; under = 0; } else if (on) { under = f < OFF * WEIGHT ? under + 1 : 0; if (under >= OFF_FRAMES) on = false; } out.push(on); }
  // The sole is counted off from the first of the steps under OFF that ended it.
  for (let i = 0; i < out.length; i++) if (out[i] && !out[i + 1] && i + 1 < out.length) { let j = i; while (j > 0 && out[j] && (+t.rows[j][k] || 0) < OFF * WEIGHT) out[j--] = false; }
  return out;
}
module.exports = { bears, P, B };

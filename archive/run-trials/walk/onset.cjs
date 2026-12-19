// Each fall before frame LIMIT: its last single stances, the bearing knee's ratio over strength by third of the stance.
const A = require(require("path").resolve(process.argv[2]));
const LIMIT = +(process.argv[3] ?? 1800);
const B = "body.mind.layers.motor.balance.";
const third = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
const rows = [];
for (const [id, t] of Object.entries(A)) {
  const ix = (q) => t.paths.indexOf(q) + 1;
  const R = t.rows;
  const y = (j) => JSON.parse(R[j][ix(B + "reading.centre")]).y;
  const y0 = y(0);
  const f = R.findIndex((_, j) => y(j) < 0.6 * y0);
  if (f < 0 || f > LIMIT) continue;
  const load = (j, s) => +(R[j][ix(B + "reading.ends.foot." + s + ".load")] ?? 0);
  const st = [];
  let cur = null;
  for (let j = Math.max(1, f - 160); j <= f; j++) {
    const l = load(j, "left") > 0, r = load(j, "right") > 0;
    const k = l && !r ? "left" : r && !l ? "right" : l && r ? "both" : "-";
    if (!cur || cur.k !== k) { cur = { k, a: j, b: j }; st.push(cur); } else cur.b = j;
  }
  const knee = (j, side) => { const m = String(R[j][ix(B + "plan.torques")]).match(new RegExp("knee\\." + side + " flexion:(-?[0-9.]+)")); return m ? Math.abs(+m[1]) : null; };
  const desc = st.filter((s) => s.k === "left" || s.k === "right").slice(-6).map((s) => {
    const n = s.b - s.a + 1;
    const parts = [0, 1, 2].map((p) => { let sum = 0, c = 0; for (let j = s.a + Math.floor(p * n / 3); j < s.a + Math.floor((p + 1) * n / 3); j++) { const k = knee(j, s.k); if (k !== null) { sum += k; c++; } } return c ? sum / c : NaN; });
    const v = JSON.parse(R[s.a][ix(B + "reading.velocity")]);
    return `${s.k[0]}${s.a}(${n}) v${Math.hypot(v.x, v.z).toFixed(1)} vy${v.y.toFixed(1)} k${parts.map((p) => p.toFixed(2)).join("/")}`;
  });
  rows.push(`${id.slice(0, 8)} down ${f}: ${desc.join(" | ")}`);
}
console.log(rows.join("\n"));

// The start's single stances (frames 120 to 1800) by speed in: the bearing leg's hip flexion, knee flexion and ankle
// dorsiflexion as solved over strength (|ratio|, and the share of frames over 1), by third of the stance; and the speed gained.
const A = require(require("path").resolve(process.argv[2]));
const B = "body.mind.layers.motor.balance.";
const bands = [[0, 1.5], [1.5, 2.2], [2.2, 2.7], [2.7, 9]];
const acc = bands.map(() => ({ n: 0, gain: 0, j: {} }));
for (const [id, t] of Object.entries(A)) {
  const ix = (q) => t.paths.indexOf(q) + 1;
  const R = t.rows;
  const d = R.findIndex((r) => String(r[ix("body.mind.layers.view.down")]) === "true");
  const end = d >= 0 ? Math.min(d - 30, 1800) : 1800;
  const load = (j, s) => +(R[j][ix(B + "reading.ends.foot." + s + ".load")] ?? 0) > 0;
  const v = (j) => { const u = JSON.parse(R[j][ix(B + "reading.velocity")]); return Math.hypot(u.x, u.z); };
  let cur = null;
  const st = [];
  for (let j = 120; j < end; j++) {
    const l = load(j, "left"), r = load(j, "right");
    const k = l && !r ? "left" : r && !l ? "right" : l && r ? "both" : "-";
    if (!cur || cur.k !== k) { cur = { k, a: j, b: j }; st.push(cur); } else cur.b = j;
  }
  for (let i = 0; i + 1 < st.length; i++) {
    const s = st[i];
    if (s.k !== "left" && s.k !== "right") continue;
    const n = s.b - s.a + 1;
    if (n < 8) continue;
    const vin = v(s.a);
    const bi = bands.findIndex(([lo, hi]) => vin >= lo && vin < hi);
    const a = acc[bi];
    a.n++;
    const nxt = st.slice(i + 1).find((x) => x.k === "left" || x.k === "right");
    a.gain += nxt ? v(nxt.a) - vin : 0;
    for (const joint of ["hip", "knee", "ankle"]) {
      const re = new RegExp(joint + "\\." + s.k + " (flexion|dorsiflexion):(-?[0-9.]+)");
      for (let p = 0; p < 3; p++) {
        let sum = 0, over = 0, c = 0;
        for (let j = s.a + Math.floor(p * n / 3); j < s.a + Math.floor((p + 1) * n / 3); j++) {
          const m = String(R[j][ix(B + "plan.torques")]).match(re);
          if (!m) continue;
          const x = Math.abs(+m[2]);
          sum += x; over += x > 1 ? 1 : 0; c++;
        }
        const key = joint + p;
        const o = (a.j[key] ??= { s: 0, o: 0, c: 0 });
        o.s += sum; o.o += over; o.c += c;
      }
    }
  }
}
acc.forEach((a, i) => {
  const parts = Object.entries(a.j).map(([k, o]) => `${k} ${(o.s / o.c).toFixed(2)}/${(100 * o.o / o.c).toFixed(0)}%`);
  console.log(bands[i].join("-"), "n", a.n, "gain", (a.gain / a.n).toFixed(2), "|", parts.join(" "));
});

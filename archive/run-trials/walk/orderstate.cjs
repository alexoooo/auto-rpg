// The stride's state at the stop order (t = 15 s) in each trial of each draw: the last foot down, how long before the order it
// landed, the stride's period, the forward speed and the lead of the centre past the stance foot.
const P = "body.mind.layers.motor.balance.";
const F = { "97b17b80": "18c", "525f7cac": "27g", "89b16fe1": "23g", "a77f5e08": "32g", "56602890": "29c", "b2e6335e": "19g" };
const out = {};
for (let K = 0; K < 5; K++) {
  const A = require(require("path").resolve(`.tmp/walk/r5-main-${K}.json`));
  for (const [id, t] of Object.entries(A)) {
    const ix = (q) => t.paths.indexOf(q) + 1;
    const L = ix(P + "reading.ends.foot.left.load"), R = ix(P + "reading.ends.foot.right.load");
    const C = ix(P + "reading.centre"), V = ix(P + "reading.velocity");
    const LM = ix(P + "reading.ends.foot.left.middle"), RM = ix(P + "reading.ends.foot.right.middle");
    const downs = [];
    for (let j = 1; j < t.rows.length; j++) {
      const r = t.rows[j], p = t.rows[j - 1];
      if (r[0] > 15.0) break;
      if (r[L] > 0 && !(p[L] > 0)) downs.push(["L", r[0]]);
      if (r[R] > 0 && !(p[R] > 0)) downs.push(["R", r[0]]);
    }
    const j = t.rows.findIndex((r) => r[0] >= 15.0);
    const r = t.rows[j];
    const last = downs.at(-1), prev = downs.at(-3);
    const v = JSON.parse(r[V]), c = JSON.parse(r[C]);
    const sp = Math.hypot(v.x, v.z);
    const m = JSON.parse(r[last[0] === "L" ? LM : RM]);
    const lead = ((c.x - m.x) * v.x + (c.z - m.z) * v.z) / sp;
    (out[id] ??= []).push({ foot: last[0], since: 15 - last[1], period: (last[1] - prev[1]) / 2, sp, lead, n: downs.length,
      flying: !(r[L] > 0) && !(r[R] > 0) });
  }
}
const rows = Object.entries(out).map(([id, ds]) => [id, ds]);
rows.sort((a, b) => (F[b[0]] ? 1 : 0) - (F[a[0]] ? 1 : 0));
for (const [id, ds] of rows) {
  console.log(id, (F[id] ?? "   ").padEnd(4), ds.map((d) => `${d.foot}${d.n} ${d.since.toFixed(3)}${d.flying ? "f" : " "} ${d.lead.toFixed(2)}`).join(" | "));
}

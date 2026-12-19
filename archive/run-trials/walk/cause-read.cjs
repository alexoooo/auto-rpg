// Every 0.1 s of a trace: speed along the walk, the plan's pace, the underway step's kind and phase, flown, pitch along travel.
const [file, key, from = 0, to = 99] = process.argv.slice(2);
const t = require(require("path").resolve(file))[key];
const ix = (p) => t.paths.indexOf(p) + 1;
const P = (r, p) => { const v = r[ix(p)]; return typeof v === "string" ? JSON.parse(v) : v; };
let next = 0;
for (const r of t.rows) {
  const time = r[0]; if (time < +from || time > +to || time < next) continue; next = time + 0.1;
  const v = P(r, "body.mind.layers.motor.balance.reading.velocity"), pace = P(r, "body.mind.layers.motor.balance.pace");
  const raw = r[ix("body.mind.layers.motor.balance.step.underway")] || "";
  const m = (k) => (raw.match(new RegExp('"' + k + '":"?([a-z.A-Z]+)')) || [])[1];
  const u = { whose: m("whose"), phase: m("phase"), kind: m("kind"), early: m("early") === "true", flown: P(r, "body.mind.layers.motor.balance.step.underway.flown") };
  const q = P(r, "body.mind.layers.view.root.rotation");
  // the root's up axis
  const { x, y, z, w } = q; const ux = 2 * (x * y - w * z), uy = 1 - 2 * (x * x + z * z), uz = 2 * (y * z + w * x);
  const sp = Math.hypot(v.x, v.z), dir = sp > 0.1 ? [v.x / sp, v.z / sp] : [0, 0];
  const pitch = Math.atan2(ux * dir[0] + uz * dir[1], uy) * 180 / Math.PI;
  const side = Math.atan2(ux * dir[1] - uz * dir[0], uy) * 180 / Math.PI;
  console.log(time.toFixed(2), "v", sp.toFixed(2), "pace", Math.hypot(pace[0], pace[1]).toFixed(2), (u.whose ?? "-") + "/" + (u.phase ?? "-"),
    u.kind ?? u.swing?.kind ?? "", u.early ? "early" : "", u.flown ? "FLOWN" : "", "pitch", pitch.toFixed(0), "roll", side.toFixed(0));
}

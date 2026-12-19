const fs = require("fs"); let src = fs.readFileSync(".tmp/walk/stance-moment.cjs", "utf8"); src = src.split("\nconst S = STANCES")[0];
src += `
const byTrial = {}; for (const s of STANCES) (byTrial[s.id] ??= []).push(s);
const rows = []; for (const a of Object.values(byTrial)) { a.sort((x, y) => x.t - y.t); for (let k = 0; k + 1 < a.length; k++) { const x = a[k], y = a[k + 1]; if (x.sp < lo || x.sp > hi || y.t - x.t > 0.5) continue; rows.push({ T: x.T, next: y.L0, first: x.first }); } }
for (const [a, b] of [[0, 0.1], [0.1, 0.15], [0.15, 0.2], [0.2, 0.25], [0.25, 0.4]]) { const r = rows.filter((q) => q.T >= a && q.T < b); if (!r.length) continue; const n = r.map((q) => q.next).sort((p, q) => p - q);
  const sd = Math.sqrt(n.reduce((s, q) => s + q * q, 0) / n.length - (n.reduce((s, q) => s + q, 0) / n.length) ** 2);
  console.log("stance " + a + "-" + b + " s: n " + r.length + ", first touch " + (r.reduce((s, q) => s + q.first, 0) / r.length).toFixed(2) + " m, next touchdown L median " + n[n.length >> 1].toFixed(1) + ", sd " + sd.toFixed(1) + ", over 10 " + r.filter((q) => q.next > 10).length); }`;
fs.writeFileSync(".tmp/walk/short-stance.gen.cjs", src); require(require("path").resolve(".tmp/walk/short-stance.gen.cjs"));

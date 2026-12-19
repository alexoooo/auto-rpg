const fs = require("fs"); let src = fs.readFileSync(".tmp/walk/stance-moment.cjs", "utf8"); src = src.split("\nconst S = STANCES")[0];
src = src.replace("STANCES.push({ id,", "STANCES.push({ side, id,");
src += `
const S = STANCES.filter((s) => s.sp >= lo && s.sp <= hi && s.T >= 0.1);
const K = ["moment", "L0", "T", "first", "last", "swingAct", "bearAct", "launchShare"];
const per = {}; for (const s of S) { const p = (per[s.id] ??= { left: [], right: [] }); p[s.side].push(s); }
const m = (a, k) => a.reduce((x, y) => x + y[k], 0) / a.length;
// Per trial, the side that pitches forward against the one that pitches back: each feature's difference.
const diffs = []; for (const [id, p] of Object.entries(per)) { if (p.left.length < 2 || p.right.length < 2) continue; const [f, b] = m(p.left, "moment") > m(p.right, "moment") ? [p.left, p.right] : [p.right, p.left]; diffs.push(Object.fromEntries(K.map((k) => [k, m(f, k) - m(b, k)]))); }
console.log("trials " + diffs.length + "; the forward side less the back side, mean over trials:"); console.log(K.map((k) => k + " " + (diffs.reduce((x, d) => x + d[k], 0) / diffs.length).toFixed(3)).join("  "));`;
fs.writeFileSync(".tmp/walk/limp.gen.cjs", src); require(require("path").resolve(".tmp/walk/limp.gen.cjs"));

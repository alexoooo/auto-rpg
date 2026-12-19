const fs = require("fs"); let src = fs.readFileSync(".tmp/walk/stance-moment.cjs", "utf8"); src = src.split("\nconst S = STANCES")[0];
src += `
for (const [a, b] of [[1, 1.5], [1.5, 2], [2, 2.5], [2.5, 3], [3, 3.5], [3.5, 4], [4, 4.5]]) { const x = STANCES.filter((s) => s.sp >= a && s.sp < b).map((s) => s.L0).sort((p, q) => p - q);
  if (x.length) console.log(a + "-" + b + " m/s: n " + x.length + ", L at touchdown median " + x[Math.floor(x.length / 2)].toFixed(1) + ", mean " + (x.reduce((p, q) => p + q, 0) / x.length).toFixed(1)); }`;
fs.writeFileSync(".tmp/walk/L-by-speed.gen.cjs", src); require(require("path").resolve(".tmp/walk/L-by-speed.gen.cjs"));

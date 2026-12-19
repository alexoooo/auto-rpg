const fs = require("fs"); let src = fs.readFileSync(".tmp/walk/stance-moment.cjs", "utf8"); src = src.split("\nconst S = STANCES")[0];
src = src.replace("STANCES.push({ id,", "STANCES.push({ side, id,");
src += `
const K = ["moment", "L0", "sp", "T", "first", "last", "swingAct", "bearAct"];
for (const side of ["left", "right"]) { const a = STANCES.filter((s) => s.side === side && s.sp >= lo && s.sp <= hi && s.T >= 0.1);
  console.log(side.padEnd(6) + " n " + a.length + " " + K.map((k) => k + " " + (a.reduce((s, x) => s + x[k], 0) / a.length).toFixed(2)).join("  ")); }`;
fs.writeFileSync(".tmp/walk/sides.gen.cjs", src); require(require("path").resolve(".tmp/walk/sides.gen.cjs"));

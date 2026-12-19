const fs = require("fs"); let src = fs.readFileSync(".tmp/walk/stance-moment.cjs", "utf8"); src = src.split("\nconst S = STANCES")[0];
src = src.replace("STANCES.push({ id,", "STANCES.push({ side, id,");
src += `
const first = {}; for (const s of STANCES.slice().sort((a, b) => a.t - b.t)) first[s.id] ??= s.side;
const S = STANCES.filter((s) => s.sp >= lo && s.sp <= hi && s.T >= 0.1);
const row = (name, a) => console.log(name.padEnd(28) + "n " + String(a.length).padStart(3) + "  moment " + (a.reduce((p, x) => p + x.moment, 0) / a.length).toFixed(1).padStart(6) + "  L0 " + (a.reduce((p, x) => p + x.L0, 0) / a.length).toFixed(1));
console.log("first flying foot by trial: " + JSON.stringify(Object.values(first).reduce((m, s) => (m[s] = (m[s] || 0) + 1, m), {})));
for (const side of ["left", "right"]) for (const own of [true, false]) row(side + (own ? ", the first foot" : ", the other foot"), S.filter((s) => s.side === side && (first[s.id] === side) === own));`;
fs.writeFileSync(".tmp/walk/side-order.gen.cjs", src); require(require("path").resolve(".tmp/walk/side-order.gen.cjs"));

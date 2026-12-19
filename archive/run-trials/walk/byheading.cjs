// A probe's drill beside main's, calm and gust trials by heading: kneeMost, stopSlow, falls.
const fs = require("fs");
const cond = {};
for (const l of fs.readFileSync(".tmp/walk/dash-conditions.txt", "utf8").trim().split("\n")) { const w = l.split(/\s+/); cond[w[0]] = { air: w[4], h: +w[6] }; }
const read = (p) => JSON.parse(fs.readFileSync(`.tmp/hub/man-run-flying-mxrnkelf/drill-${p}.json`, "utf8")).feet;
const [a, b] = process.argv.slice(2).map(read);
const f = (x, k) => (x?.[k] ?? NaN).toFixed(k === "falls" ? 0 : 2);
for (const air of ["calm", "gusts"]) {
  console.log(`${air}: heading  kneeMost main/new  stopSlow main/new  falls main/new`);
  const ids = Object.keys(cond).filter((id) => cond[id].air === air).sort((x, y) => cond[x].h - cond[y].h);
  for (const id of ids) { const k = `dash-twin ${id}`; console.log(String(cond[id].h).padStart(6), f(a[k], "kneeMost").padStart(7), f(b[k], "kneeMost").padStart(7), f(a[k], "stopSlow").padStart(7), f(b[k], "stopSlow").padStart(7), f(a[k], "falls").padStart(3), f(b[k], "falls").padStart(3)); }
  const sd = (d) => { const v = ids.map((id) => d[`dash-twin ${id}`]?.kneeMost).filter(Number.isFinite); const m = v.reduce((s, x) => s + x, 0) / v.length; return [m, Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length)]; };
  console.log("kneeMost mean, sd across headings: main", sd(a).map((x) => x.toFixed(2)).join(", "), " new", sd(b).map((x) => x.toFixed(2)).join(", "));
}

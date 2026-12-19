// Pair drill argv[2] against drill argv[3] (same task) on its cell and feet measures.
const r = (f) => JSON.parse(require("fs").readFileSync(".tmp/hub/" + (process.argv[4] ?? "man-run-flying-mxrnkelf") + "/drill-" + f + ".json", "utf8"));
const a = r(process.argv[2]);
const b = r(process.argv[3]);
const pc = (x, y) => {
  const ks = Object.keys(x).filter((k) => k in y && x[k] != null && y[k] != null);
  const d = ks.map((k) => x[k] - y[k]);
  const n = d.length;
  const mu = d.reduce((s, v) => s + v, 0) / n;
  const se = Math.sqrt(d.reduce((s, v) => s + (v - mu) ** 2, 0) / (n - 1)) / Math.sqrt(n);
  return `${mu.toFixed(4)} ± ${se.toFixed(4)} (${se ? (Math.abs(mu) / se).toFixed(1) : "-"}x)`;
};
const out = [`its cell ${pc(a["its cell"], b["its cell"])}`];
for (const m of (process.env.M ? process.env.M.split(",") : ["falls", "stopDown", "stopSeconds", "stopDistance", "reach2", "reach3", "reach36", "reach4", "covered2", "covered3", "lift", "stubs", "lean"])) {
  const x = {}, y = {};
  for (const k in a.feet) x[k] = a.feet[k][m];
  for (const k in b.feet) y[k] = b.feet[k][m];
  out.push(`${m} ${pc(x, y)}`);
}
console.log(out.join("; "));

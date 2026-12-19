// The mean of each named field over a drill's cells (node drillmeans.cjs <probe>...): unpaired, for drills whose trials differ.
const fs = require("fs");
const fields = (process.env.M ?? "falls,stopDown,reach2,reach3,stopSpeed,stopSlow,stopSeconds").split(",");
for (const p of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(`.tmp/hub/man-run-flying-mxrnkelf/drill-${p}.json`, "utf8"));
  const cells = Object.values(d.feet);
  const out = fields.map((f) => {
    const xs = cells.map((c) => c[f]).filter((x) => typeof x === "number");
    return `${f} ${(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(3)}${xs.length < cells.length ? `(${xs.length})` : ""}`;
  });
  console.log(p, "cells", cells.length, out.join(" "));
}

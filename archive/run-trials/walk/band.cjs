// stopDown per trial by the cell's speed at the order, for drills argv[2..] of the dash.
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(require("fs").readFileSync(".tmp/hub/man-run-flying-mxrnkelf/drill-" + f + ".json", "utf8"));
  const bands = [[0, 2.85], [2.85, 3.0], [3.0, 3.15], [3.15, 9]];
  const out = bands.map(([lo, hi]) => {
    const cells = Object.values(d.feet).filter((c) => c.stopSpeed >= lo && c.stopSpeed < hi);
    const down = cells.reduce((s, c) => s + (c.stopDown ?? 0), 0);
    return `${lo}-${hi}: ${cells.length} cells ${(cells.length ? down / cells.length : 0).toFixed(3)}`;
  });
  const all = Object.values(d.feet);
  console.log(f, "falls", (all.reduce((s, c) => s + c.falls, 0) / all.length).toFixed(3), "stopDown", (all.reduce((s, c) => s + c.stopDown, 0) / all.length).toFixed(3), "|", out.join(" | "));
}

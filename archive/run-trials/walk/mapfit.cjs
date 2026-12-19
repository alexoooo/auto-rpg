// The step-to-step map by speed band. (a) from the landed code's steps alone: next state = c + A s, A's spectral radius and
// diagonal (an error in each that persists or shrinks), with the rule's choices folded in. (b) pooled over every trace:
// next = c + A s + B u, the choices' effect on the next take-off's speed and pitch, each with its standard error.
const fs = require("fs");
const read = (f) => fs.readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l)).map((d) => ({ ...d, u: d.u.slice(0, 4) }));
const base = read(process.argv[2]); const pooled = base.concat(...process.argv.slice(3).map(read));
const S = ["speed", "height", "vy", "pitch", "lean"]; const U = ["ahead", "stance", "push along", "push up"];
const bands = [[1.5, 2.5], [2.5, 3], [3, 3.5], [3.5, 5]];
function lsq(X, Y) { // returns coefficients (cols x outs) and SEs
  const n = X.length, p = X[0].length, q = Y[0].length; const XtX = Array.from({ length: p }, () => new Array(p).fill(0)); const XtY = Array.from({ length: p }, () => new Array(q).fill(0));
  for (let r = 0; r < n; r++) for (let a = 0; a < p; a++) { for (let b = 0; b < p; b++) XtX[a][b] += X[r][a] * X[r][b]; for (let c = 0; c < q; c++) XtY[a][c] += X[r][a] * Y[r][c]; }
  for (let a = 0; a < p; a++) XtX[a][a] += 1e-6 * (XtX[a][a] || 1);
  const inv = invert(XtX); const W = inv.map((row) => Array.from({ length: q }, (_, c) => row.reduce((s, v, k) => s + v * XtY[k][c], 0)));
  const res = Array.from({ length: q }, (_, c) => X.reduce((s, x, r) => { const e = Y[r][c] - x.reduce((t, v, k) => t + v * W[k][c], 0); return s + e * e; }, 0) / Math.max(n - p, 1));
  const se = inv.map((row, a) => res.map((rv) => Math.sqrt(rv * row[a]))); return { W, se, res };
}
function invert(M) { const n = M.length; const A = M.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i];
    for (let c = 0; c < 2 * n; c++) A[i][c] /= d; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i]; for (let c = 0; c < 2 * n; c++) A[r][c] -= f * A[i][c]; } }
  return A.map((r) => r.slice(n)); }
function radius(A) { let v = A.map((_, i) => (i === 0 ? 1 : 0.3)); let g = 0; const N = 60; for (let k = 0; k < N; k++) { const w = A.map((row) => row.reduce((s, x, j) => s + x * v[j], 0)); const nm = Math.hypot(...w); g += Math.log(nm); v = w.map((x) => x / nm); } return Math.exp(g / N); }
for (const [lo, hi] of bands) {
  const b = base.filter((d) => d.s[0] >= lo && d.s[0] < hi);
  if (b.length > 20) { const { W } = lsq(b.map((d) => [1, ...d.s]), b.map((d) => d.n)); const A = S.map((_, i) => S.map((_, j) => W[1 + j][i]));
    console.log(`${lo}-${hi} m/s, landed code, ${b.length} steps: spectral radius ${radius(A).toFixed(2)}; each kept to the next take-off: ` + S.map((n, i) => `${n} ${A[i][i].toFixed(2)}`).join(", "));
    console.log("   pitch's next from: " + S.map((n, j) => `${n} ${A[3][j].toFixed(2)}`).join(", ") + "; speed's next from: " + S.map((n, j) => `${n} ${A[0][j].toFixed(2)}`).join(", ")); }
  const p = pooled.filter((d) => d.s[0] >= lo && d.s[0] < hi && d.u.every(Number.isFinite));
  if (p.length > 30) { const { W, se } = lsq(p.map((d) => [1, ...d.s, ...d.u]), p.map((d) => d.n));
    const row = (out) => U.map((n, k) => `${n} ${W[1 + S.length + k][out].toFixed(2)}±${se[1 + S.length + k][out].toFixed(2)}`).join(", ");
    const sd = U.map((_, k) => { const xs = p.map((d) => d.u[k]); const m = xs.reduce((a, x) => a + x, 0) / xs.length; return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length); });
    console.log(`   pooled ${p.length} steps; the choices' spread (sd): ` + U.map((n, k) => `${n} ${sd[k].toFixed(3)}`).join(", "));
    console.log("   next speed per unit choice: " + row(0)); console.log("   next pitch per unit choice: " + row(3)); }
}

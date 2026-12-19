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
module.exports = { lsq };

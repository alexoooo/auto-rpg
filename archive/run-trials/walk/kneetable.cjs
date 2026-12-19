const A = require(require('path').resolve(process.argv[2]));
const J = (v) => typeof v === 'string' && /^[\[{]/.test(v) ? JSON.parse(v) : v;
const ang = (a, b) => { const d = Math.abs(a.x*b.x + a.y*b.y + a.z*b.z + a.w*b.w); return 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI; };
const L = [];
for (const [id, t] of Object.entries(A)) {
  const P = t.paths.map(p => p.replace('body.mind.layers.motor.balance.', 'B.').replace('body.mind.layers.view.segments.', 'S.'));
  const c = (n) => P.indexOf(n) + 1; const g = (r, n) => J(r[c(n)]);
  const down = t.rows.find(r => g(r, 'body.mind.layers.view.down'))?.[0] ?? 99;
  for (const side of ['left', 'right']) { let prev = true;
    t.rows.forEach((r, k) => { const on = g(r, `B.reading.ends.foot.${side}.touching`);
      if (on && !prev && r[0] > 1.5 && r[0] < Math.min(down - 0.5, 15)) { const v = g(r, 'B.reading.velocity'); const sp = Math.hypot(v.x, v.z);
        if (sp >= 2.5) { const w = t.rows.slice(k, k + 24); const cy0 = g(r, 'B.reading.centre').y; const low = Math.min(...w.map(x => g(x, 'B.reading.centre').y));
          const v2 = g(w.at(-1), 'B.reading.velocity'); L.push([ang(g(r, `S.thigh.${side}.rotation`), g(r, `S.shank.${side}.rotation`)), cy0 - low, sp - Math.hypot(v2.x, v2.z)]); } }
      prev = on; }); } }
const bins = [[0, 25], [25, 30], [30, 35], [35, 40], [40, 50], [50, 999]];
for (const [a, b] of bins) { const s = L.filter(x => x[0] >= a && x[0] < b); console.log(`${a}-${b}`.padEnd(7), String(s.length).padStart(4), 'drops>5cm', s.filter(x => x[1] > 0.05).length, 'lost', s.length ? (s.reduce((q, x) => q + x[2], 0) / s.length).toFixed(2) : '-'); }
const ks = L.map(x => x[0]).sort((a, b) => a - b);
console.log('n', L.length, 'mean', (ks.reduce((a, b) => a + b, 0) / ks.length).toFixed(1), 'p5', ks[Math.floor(ks.length * 0.05)].toFixed(1), 'under30', ks.filter(k => k < 30).length, (100 * ks.filter(k => k < 30).length / ks.length).toFixed(1) + '%');

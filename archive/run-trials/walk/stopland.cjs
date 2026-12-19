const A = require(require('path').resolve(process.argv[2]));
const J = (v) => typeof v === 'string' && /^[\[{]/.test(v) ? JSON.parse(v) : v;
const ang = (a, b) => { const d = Math.abs(a.x*b.x + a.y*b.y + a.z*b.z + a.w*b.w); return 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI; };
const out = [];
for (const [id, t] of Object.entries(A)) {
  const P = t.paths.map(p => p.replace('body.mind.layers.motor.balance.', 'B.').replace('body.mind.layers.view.segments.', 'S.'));
  const c = (n) => P.indexOf(n) + 1; const g = (r, n) => J(r[c(n)]);
  if (t.rows.find(r => r[0] < 15 && g(r, 'body.mind.layers.view.down'))) continue;
  const fell = !!t.rows.find(r => g(r, 'body.mind.layers.view.down'));
  const lands = [];
  for (const side of ['left', 'right']) { let prev = true;
    t.rows.forEach((r, k) => { const on = g(r, `B.reading.ends.foot.${side}.touching`);
      if (on && !prev && r[0] > 14.6 && r[0] < 15.8) lands.push({ t: r[0], side, knee: ang(g(r, `S.thigh.${side}.rotation`), g(r, `S.shank.${side}.rotation`)), cy: g(r, 'B.reading.centre').y, sp: Math.hypot(g(r, 'B.reading.velocity').x, g(r, 'B.reading.velocity').z) });
      prev = on; }); }
  lands.sort((a, b) => a.t - b.t);
  const last = lands.filter(l => l.t < 15).at(-1), first = lands.filter(l => l.t >= 15).slice(0, 2);
  out.push({ id: id.slice(0, 8), fell, last, first });
}
const m = (a, f) => (a.reduce((s, x) => s + f(x), 0) / a.length);
for (const grp of [['stood', out.filter(o => !o.fell)], ['fell', out.filter(o => o.fell)]]) {
  const a = grp[1].filter(o => o.last && o.first.length === 2); if (!a.length) { console.log(grp[0], 0); continue; }
  console.log(grp[0], a.length, 'last before order: knee', m(a, o => o.last.knee).toFixed(1), 'cy', m(a, o => o.last.cy).toFixed(3), 'spd', m(a, o => o.last.sp).toFixed(2),
    '| first after: knee', m(a, o => o.first[0].knee).toFixed(1), 'cy', m(a, o => o.first[0].cy).toFixed(3), '| second: knee', m(a, o => o.first[1].knee).toFixed(1), 'cy', m(a, o => o.first[1].cy).toFixed(3));
}

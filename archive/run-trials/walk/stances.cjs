const A = require(require('path').resolve(process.argv[2]));
const J = (v) => typeof v === 'string' && /^[\[{]/.test(v) ? JSON.parse(v) : v;
const ang = (a, b) => { const d = Math.abs(a.x*b.x + a.y*b.y + a.z*b.z + a.w*b.w); return 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI; };
for (const [id, t] of Object.entries(A)) {
  const P = t.paths.map(p => p.replace('body.mind.layers.motor.balance.', 'B.').replace('body.mind.layers.view.segments.', 'S.'));
  const c = (n) => P.indexOf(n) + 1; const g = (r, n) => J(r[c(n)]);
  const down = t.rows.find(r => g(r, 'body.mind.layers.view.down'))?.[0] ?? 99;
  console.log('==', id, 'down', down);
  // right stances: runs of right touching with left not touching
  let run = null; const out = [];
  for (const r of t.rows) {
    if (r[0] < 2 || r[0] > down) continue;
    const on = g(r, 'B.reading.ends.foot.right.touching');
    if (on && !run) run = { t0: r[0], rows: [] };
    if (on) run.rows.push(r);
    if (!on && run) { if (run.rows.length > 3) out.push(run); run = null; }
  }
  if (run && run.rows.length > 3) out.push(run);
  for (const s of out) {
    const r0 = s.rows[0], ce = g(r0, 'B.reading.centre'), v = g(r0, 'B.reading.velocity'), m = g(r0, 'B.reading.ends.foot.right.middle');
    const sp = Math.hypot(v.x, v.z), ux = v.x / sp, uz = v.z / sp;
    const ahead = (m.x - ce.x) * ux + (m.z - ce.z) * uz;
    const loads = s.rows.map(r => g(r, 'B.reading.ends.foot.right.load'));
    const fy = s.rows.map(r => g(r, 'B.reading.ends.foot.right.asked.force').y);
    const miss = s.rows.map(r => g(r, 'B.plan.missed').y);
    const knee = s.rows.map(r => ang(g(r, 'S.thigh.right.rotation'), g(r, 'S.shank.right.rotation')));
    const ankle = s.rows.map(r => ang(g(r, 'S.shank.right.rotation'), g(r, 'S.foot.right.rotation')));
    const sole = s.rows.map(r => g(r, 'B.reading.ends.foot.right.middle').y);
    const cy = s.rows.map(r => g(r, 'B.reading.centre').y);
    const vEnd = g(s.rows.at(-1), 'B.reading.velocity'), spEnd = Math.hypot(vEnd.x, vEnd.z);
    const push = s.rows.filter(r => g(r, 'B.plan.push.on')).length;
    const mx = (a) => Math.max(...a), mn = (a) => Math.min(...a);
    console.log(s.t0.toFixed(3), 'dur', (s.rows.at(-1)[0] - s.t0 + 0.0083).toFixed(3), 'spd', sp.toFixed(2), '->', spEnd.toFixed(2),
      'ahead', ahead.toFixed(3), 'rest', (+g(r0, 'B.plan.rest')).toFixed(3), 'reach', (+g(r0, 'B.plan.reach')).toFixed(3),
      'cy', cy[0].toFixed(3), mn(cy).toFixed(3), cy.at(-1).toFixed(3), 'load max', mx(loads).toFixed(0), 'askFy max', mx(fy).toFixed(0),
      'missY max', mx(miss).toFixed(0), 'push', push + '/' + s.rows.length, 'knee', knee[0].toFixed(0), mx(knee).toFixed(0), knee.at(-1).toFixed(0),
      'ankle', ankle[0].toFixed(0), mx(ankle).toFixed(0), 'sole y', mn(sole).toFixed(3), mx(sole).toFixed(3));
  }
}

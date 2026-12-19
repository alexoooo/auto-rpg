// node hip-read.cjs <trace> [every s]: the run's first strides on 7795aecf: lean asked vs pelvis pitch, bank vs roll, the hips' pull/ceiling.
const [file, every = "0.04"] = process.argv.slice(2);
const t = require(file)["7795aecf"]; const p = x => { if (typeof x !== "string") return x; try { return JSON.parse(x); } catch { return x; } };
const ix = s => 1 + t.paths.findIndex(x => x.endsWith(s)); const at = (r, s) => p(r[ix(s)]); const D = x => (x * 180 / Math.PI).toFixed(0).padStart(4);
const t0 = 1.02; const H = 0.196; const fw = [Math.sin(H), 0, Math.cos(H)], rt = [Math.cos(H), 0, -Math.sin(H)];
const rot = (q, v) => { const { x, y, z, w } = q; const a = w*v[0] + y*v[2] - z*v[1], b = w*v[1] + z*v[0] - x*v[2], c = w*v[2] + x*v[1] - y*v[0], d = -x*v[0] - y*v[1] - z*v[2];
  return [a*w - d*x - b*z + c*y, b*w - d*y - c*x + a*z, c*w - d*z - a*y + b*x]; };
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const r0 = t.rows.find(r => r[0] >= t0); const q0 = at(r0, "root.rotation"); const upL = rot({ x: -q0.x, y: -q0.y, z: -q0.z, w: q0.w }, [0, 1, 0]);
const pull = (r, i) => `${(+at(r, "pulled." + i)).toFixed(0).padStart(5)}/${(+at(r, "ceiling." + i)).toFixed(0).padStart(3)}`;
console.log("  +t  run ph   pace v   | lean asked pelvis pitch | bank roll | Lhip flex  abd   IR  act | Rhip flex  abd   IR  act | feet y L R");
let last = -1;
for (const r of t.rows) { const tt = r[0] - t0; if (tt < 0.28 || tt > 1.45) continue; if (tt - last < +every - 1e-6) continue; last = tt;
  const d = rot(at(r, "root.rotation"), upL); const pitch = Math.atan2(dot(d, fw), d[1]), roll = Math.atan2(dot(d, rt), d[1]); const v = at(r, "reading.velocity");
  const L = at(r, "left.position"), R = at(r, "right.position");
  console.log(`${tt.toFixed(2).padStart(5)} ${at(r, "running") ? "R" : "-"} ${(+at(r, "run.phase")).toFixed(2)} ${(+at(r, "run.pace")).toFixed(2)} ${Math.hypot(v.x, v.z).toFixed(2)} | ${D(+at(r, "run.lean"))} ${D(pitch)} | ${D(+at(r, "run.bank"))} ${D(roll)} | ${pull(r, 16)} ${pull(r, 17)} ${pull(r, 18)} ${(+at(r, "activation.16")).toFixed(2)} | ${pull(r, 29)} ${pull(r, 30)} ${pull(r, 31)} ${(+at(r, "activation.29")).toFixed(2)} | ${L.y.toFixed(2)} ${R.y.toFixed(2)}`); }

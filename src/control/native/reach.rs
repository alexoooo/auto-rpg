//! **The reach solver**: the angles that put a point of an arm or a leg at a place (`solveReach`,
//! src/control/reach.ts, which says what is asked and answered). Built by `npm run native`.
//!
//! Its arithmetic is JavaScript's: 64-bit floats, no fused operations, and fdlibm's tangent and
//! arctangent, which `libm` has as `src/core/math/real.ts` has them. It was written from the TypeScript
//! it took the place of, each operation in the same order, and gave its answers to the bit.
//!
//! The host writes a question into `Io`, calls `solve`, and reads the answer there. Nothing else is
//! kept from one call to the next.
//!
//! The method is damped least squares. Each pass moves the free angles by J' (J J' + d^2)^-1 e, with e
//! what is left to the place and J how each angle moves the point, and then clamps each to its range.
//! Where there are more free angles than rows asked, a pull toward the preferred angles is added in the
//! directions that do not move the point, so a redundant arm settles where the posture asks.
#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

const JOINTS: usize = 16;
const FREE: usize = 24;
const S: usize = 6;
const PI: f64 = core::f64::consts::PI;
/// The most passes a solve takes.
const PASSES: u32 = 200;
/// A solve ends once no angle moves this much in a pass, rad. A path's rates are differences of its
/// answers, so an answer must not carry an unfinished drift along the posture's pull.
const TOLERANCE: f64 = 1e-10;
/// The damping of a step, m, so a straight arm does not fling.
const DAMPING: f64 = 0.01;
/// How far short of a half turn every angle is kept, rad. A half turn has no rotation, and here the half
/// angle's tangent is 20, so a servo a few degrees off still reads the angle on the same side.
const SHORT: f64 = 0.1;
/// The least a point moves for a radian, m, for the posture's pull to be kept off that direction. At an
/// arm's decimetre a radian the pull's leak into the place is a part in a hundred million.
const BLIND: f64 = 1e-5;
/// Within this share of the last link of the chain's full stretch, a place is near it: the posture's pull
/// is not asked there, and the damping grows with the error.
const NEAR: f64 = 0.2;
/// How far short of full stretch a place out of reach is brought, as a share of the last link. It keeps
/// the arm bent, where J has full rank. A margin of a few millimetres instead leaves a club arm's solves slow.
const STRETCH: f64 = 0.04;
/// How the damping's square grows near full stretch for each metre of error, m, so a step toward a place
/// the ranges keep out of reach does not overshoot.
const GROWTH: f64 = 0.1;
/// How far inside its range an angle at a stop is begun where the place asks the chain shorter, rad (`unbent`).
const ESCAPE: f64 = 0.05;
/// The share of the way to the preferred angles each pass asks for. It and `TURN` shape the path to the
/// answer, not where it ends.
const PULL: f64 = 0.5;
/// The most any angle turns in a pass, rad, the whole step scaled alike.
const TURN: f64 = 0.2;

type V = [f64; 3];
type Q = [f64; 4];

/// What the host writes and reads, every field a 64-bit float. `reach.ts` has the same layout by offsets.
#[repr(C)]
pub struct Io {
    joints: f64, free: f64, tasks: f64, unbend: f64,
    joint: [Joint; JOINTS],
    freedom: [Freedom; FREE],
    task: [[V; 2]; 2],
    target: Q,
    angles: [V; JOINTS],
    lever: f64, left: f64, passes: f64, still: f64,
}
#[repr(C)] #[derive(Clone, Copy)]
struct Joint { centre: V, axes: [V; 3], dofs: f64, sign: V }
#[repr(C)] #[derive(Clone, Copy)]
struct Freedom { joint: f64, k: f64, min: f64, max: f64, preferred: f64 }

#[derive(Clone, Copy)]
struct Free { j: usize, k: usize, least: f64, most: f64, preferred: f64 }
struct Walk { before: [Q; JOINTS], centre: [V; JOINTS], last: Q, half: [V; JOINTS], spin: [V; FREE] }

static mut IO: Io = unsafe { core::mem::zeroed() };
#[no_mangle] pub extern "C" fn io() -> *mut Io { &raw mut IO }
#[no_mangle] pub extern "C" fn size() -> usize { core::mem::size_of::<Io>() / 8 }

#[inline(always)] fn sqrt(x: f64) -> f64 { core::arch::wasm32::f64x2_extract_lane::<0>(core::arch::wasm32::f64x2_sqrt(core::arch::wasm32::f64x2_splat(x))) }
// WebAssembly's own minimum and maximum treat signed zeros and what is no number as JavaScript's do.
#[inline(always)] fn max(a: f64, b: f64) -> f64 { use core::arch::wasm32::*; f64x2_extract_lane::<0>(f64x2_max(f64x2_splat(a), f64x2_splat(b))) }
#[inline(always)] fn min(a: f64, b: f64) -> f64 { use core::arch::wasm32::*; f64x2_extract_lane::<0>(f64x2_min(f64x2_splat(a), f64x2_splat(b))) }
#[inline(always)] fn abs(x: f64) -> f64 { f64::from_bits(x.to_bits() & !(1 << 63)) }
/// `hypot` of src/core/math/real.ts.
fn hypot(a: f64, b: f64, c: f64) -> f64 {
    let (x, y, z) = (abs(a), abs(b), abs(c));
    let l = max(max(x, y), z);
    if x == f64::INFINITY || y == f64::INFINITY || z == f64::INFINITY { return f64::INFINITY }
    if l == 0.0 { return 0.0 }
    let first = (x / l) * (x / l);
    let second = (y / l) * (y / l);
    let both = first + second;
    sqrt(both + ((z / l) * (z / l) - ((both - first) - second))) * l
}
/// `normIn` of src/core/math/real.ts.
fn norm(e: &[f64]) -> f64 {
    let mut largest = 0.0;
    for &v in e { largest = max(largest, abs(v)) }
    if largest == 0.0 { return 0.0 }
    let (mut sum, mut compensation) = (0.0, 0.0);
    for &v in e {
        let n = abs(v) / largest;
        let summand = n * n - compensation;
        let next = sum + summand;
        compensation = (next - sum) - summand;
        sum = next;
    }
    sqrt(sum) * largest
}
#[inline(always)] fn sub(a: V, b: V) -> V { [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
#[inline(always)] fn add(a: V, b: V) -> V { [a[0] + b[0], a[1] + b[1], a[2] + b[2]] }
#[inline(always)] fn turned(v: V, q: &Q) -> V {
    let tx = 2.0 * (q[1] * v[2] - q[2] * v[1]);
    let ty = 2.0 * (q[2] * v[0] - q[0] * v[2]);
    let tz = 2.0 * (q[0] * v[1] - q[1] * v[0]);
    [v[0] + q[3] * tx + q[1] * tz - q[2] * ty, v[1] + q[3] * ty + q[2] * tx - q[0] * tz, v[2] + q[3] * tz + q[0] * ty - q[1] * tx]
}
#[inline(always)] fn mul(a: &Q, b: &Q) -> Q {
    [a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
     -a[0] * b[2] + a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
     a[0] * b[1] - a[1] * b[0] + a[2] * b[3] + a[3] * b[2],
     -a[0] * b[0] - a[1] * b[1] - a[2] * b[2] + a[3] * b[3]]
}
/// Walk the chain at `angles`: the turn before each joint and its centre, and for each free angle its spin,
/// the axis that everything beyond its joint turns about for a unit of its rate. A joint of two angles leans
/// its axes as its lock asks (`motionAxesToRef`, src/core/bodies/build/joint-state.ts). False where an angle
/// reaches a half turn, which has no rotation.
fn walk(w: &mut Walk, chain: &[Joint], angles: &[V; JOINTS], free: &[Free]) -> bool {
    w.last = [0.0, 0.0, 0.0, 1.0];
    for j in 0..chain.len() {
        let joint = &chain[j];
        w.before[j] = w.last;
        w.centre[j] = if j == 0 { joint.centre } else { add(w.centre[j - 1], turned(sub(joint.centre, chain[j - 1].centre), &w.last)) };
        let dofs = joint.dofs as usize;
        let mut h = [0.0; 3];
        for k in 0..dofs.min(3) {
            let a = joint.sign[k] * angles[j][k];
            if !(abs(a) < PI) { return false }
            h[k] = libm::tan(a / 2.0);
        }
        w.half[j] = h;
        let q = 1.0 / sqrt(1.0 + h[0] * h[0] + h[1] * h[1] + h[2] * h[2]);
        let (x, y, z) = (q * h[0], q * h[1], q * h[2]);
        let [a, b, c] = &joint.axes;
        w.last = mul(&w.last, &[x * a[0] + y * b[0] + z * c[0], x * a[1] + y * b[1] + z * c[1], x * a[2] + y * b[2] + z * c[2], q]);
    }
    let mut read = usize::MAX;
    let mut axes = [[0.0; 3]; 3];
    let mut w2 = 0.0;
    for c in 0..free.len() {
        let f = &free[c];
        let joint = &chain[f.j];
        let dofs = joint.dofs as usize;
        let h = &w.half[f.j];
        if f.j != read {
            read = f.j;
            w2 = 1.0 / (1.0 + h[0] * h[0] + h[1] * h[1] + h[2] * h[2]);
            if dofs == 2 {
                let z = &joint.axes[2];
                let lean = [-h[1], h[0]];
                for k in 0..2 { for i in 0..3 { axes[k][i] = joint.sign[k] * (joint.axes[k][i] + lean[k] * z[i]) } }
            } else { for k in 0..dofs.min(3) { for i in 0..3 { axes[k][i] = joint.axes[k][i] * joint.sign[k] } } }
        }
        let (x, y, z) = (h[0], h[1], h[2]);
        let t = h[f.k];
        let column = match f.k { 0 => [1.0, z, -y], 1 => [-z, 1.0, x], _ => [y, -x, 1.0] };
        let mut s = [0.0; 3];
        for i in 0..dofs.min(3) {
            let share = joint.sign[i] * joint.sign[f.k] * (w2 * column[i] * (1.0 + t * t));
            for a in 0..3 { s[a] += axes[i][a] * share }
        }
        w.spin[c] = turned(s, &w.before[f.j]);
    }
    true
}
/// Where `point` of the last segment is, as the chain was walked.
#[inline(always)] fn walked(w: &Walk, chain: &[Joint], point: V) -> V {
    let end = chain.len() - 1;
    add(w.centre[end], turned(sub(point, chain[end].centre), &w.last))
}
/// How a point at `at` moves for a unit of free angle `c`.
#[inline(always)] fn column(w: &Walk, c: usize, j: usize, at: V) -> V {
    let s = w.spin[c];
    let [x, y, z] = sub(at, w.centre[j]);
    [s[1] * z - s[2] * y, s[2] * x - s[0] * z, s[0] * y - s[1] * x]
}
/// The chain's length from joint `base` out to `point`, which no angles exceed, and its last link's.
fn stretch(chain: &[Joint], base: usize, point: V) -> (f64, f64) {
    let (mut sum, mut link) = (0.0, 0.0);
    for j in base..chain.len() {
        let d = sub(if j + 1 < chain.len() { chain[j + 1].centre } else { point }, chain[j].centre);
        link = hypot(d[0], d[1], d[2]);
        sum += link;
    }
    (sum, link)
}
/// The first joint a free angle moves.
fn base(chain: &[Joint], free: &[Free]) -> usize { free.iter().fold(chain.len() - 1, |b, f| b.min(f.j)) }
/// The places the solve goes to, and whether the first is near the chain's full stretch. A place past the
/// stretch less twice `STRETCH` is brought in along its line from the chain's base, smoothly, and never lies
/// past the stretch less `STRETCH`; a second place moves with it. So a place out of reach is pointed at with the
/// arm still bent. A chain of one joint keeps its places.
fn places(w: &Walk, chain: &[Joint], free: &[Free], tasks: &[[V; 2]], goal: &mut [V; 2]) -> bool {
    let base = base(chain, free);
    let d = sub(tasks[0][1], w.centre[base]);
    let (mut near, mut scale) = (false, 1.0);
    if base < chain.len() - 1 {
        let (stretch, link) = stretch(chain, base, tasks[0][0]);
        let apart = hypot(d[0], d[1], d[2]);
        let short = STRETCH * link;
        let eased = stretch - 2.0 * short;
        near = apart > stretch - NEAR * link;
        if eased > 0.0 && apart > eased { scale = (stretch - short - short * short / (apart - stretch + 3.0 * short)) / apart }
    }
    for i in 0..tasks.len() {
        goal[i] = if scale == 1.0 { tasks[i][1] } else { add(tasks[i][1], [d[0] * (scale - 1.0), d[1] * (scale - 1.0), d[2] * (scale - 1.0)]) };
    }
    near
}
/// Whether an angle was moved off a stop. A chain straight at a stop (a knee locked straight) has no way to
/// shorten itself that J sees. Where the place is nearer than such a chain holds the point, each angle at a stop
/// whose preferred angle lies inside its range is begun `ESCAPE` toward it.
fn unbent(w: &Walk, chain: &[Joint], free: &[Free], angles: &mut [V; JOINTS], point: V, at: V, goal: V) -> bool {
    let base = base(chain, free);
    if base == chain.len() - 1 { return false }
    let (stretch, link) = stretch(chain, base, point);
    let from = w.centre[base];
    let (a, g) = (sub(at, from), sub(goal, from));
    let apart = hypot(a[0], a[1], a[2]);
    if !(apart > stretch - NEAR * link) || !(hypot(g[0], g[1], g[2]) < apart) { return false }
    let mut moved = false;
    for f in free {
        let angle = angles[f.j][f.k];
        if angle <= f.least && f.preferred > f.least { angles[f.j][f.k] = min(f.least + ESCAPE, f.preferred) }
        else if angle >= f.most && f.preferred < f.most { angles[f.j][f.k] = max(f.most - ESCAPE, f.preferred) }
        else { continue }
        moved = true;
    }
    moved
}
#[inline(always)] fn det(a: f64, b: f64, c: f64, d: f64, e: f64, f: f64, g: f64, h: f64, i: f64) -> f64 { a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) }
/// `a x = b` of `R` rows: Cramer's rule for three, elimination with pivoting for more.
#[inline(always)] fn linear<const R: usize>(a: &[[f64; S]; S], b: &[f64; S], x: &mut [f64; S]) {
    if R == 3 {
        let d = det(a[0][0], a[0][1], a[0][2], a[1][0], a[1][1], a[1][2], a[2][0], a[2][1], a[2][2]);
        x[0] = det(b[0], a[0][1], a[0][2], b[1], a[1][1], a[1][2], b[2], a[2][1], a[2][2]) / d;
        x[1] = det(a[0][0], b[0], a[0][2], a[1][0], b[1], a[1][2], a[2][0], b[2], a[2][2]) / d;
        x[2] = det(a[0][0], a[0][1], b[0], a[1][0], a[1][1], b[1], a[2][0], a[2][1], b[2]) / d;
        return;
    }
    let mut k = [[0.0; S + 1]; S];
    for r in 0..R { k[r][..R].copy_from_slice(&a[r][..R]); k[r][R] = b[r] }
    for c in 0..R {
        let mut pivot = c;
        for r in c + 1..R { if abs(k[r][c]) > abs(k[pivot][c]) { pivot = r } }
        k.swap(c, pivot);
        let top = k[c];
        for r in c + 1..R {
            let f = k[r][c] / top[c];
            if f != 0.0 { for i in c..=R { k[r][i] -= f * top[i] } }
        }
    }
    for r in (0..R).rev() {
        let mut sum = k[r][R];
        for i in r + 1..R { sum -= k[r][i] * x[i] }
        x[r] = sum / k[r][r];
    }
}
/// A free angle's column of J against `x`.
#[inline(always)] fn across<const R: usize>(j: &[f64; S], x: &[f64; S]) -> f64 {
    let mut sum = j[0] * x[0];
    for r in 1..R { sum += j[r] * x[r] }
    sum
}
/// 0 solved; 1 an angle reached a half turn; 2 the two points are one.
#[no_mangle] pub extern "C" fn solve() -> u32 {
    let io = unsafe { &mut *(&raw mut IO) };
    let orient = io.lever > 0.0;
    if io.tasks == 2.0 { run::<5>(io, false) } else if orient { run::<6>(io, true) } else { run::<3>(io, false) }
}
/// `solve` for `R` rows. One point asks three. A turn beside it asks three more, as errors of angle times its
/// lever. Two points of one rigid body can be asked five things, not six: the first point's place, and the
/// second's error along two directions square to the line between them, whose length is the body's own.
fn run<const R: usize>(io: &mut Io, orient: bool) -> u32 {
    let (joints, n, tasks) = ((io.joints as usize).min(JOINTS), (io.free as usize).min(FREE), (io.tasks as usize).min(2));
    let chain = &io.joint[..joints];
    let tasks = &io.task[..tasks];
    let angles = &mut io.angles;
    let mut frees = [Free { j: 0, k: 0, least: 0.0, most: 0.0, preferred: 0.0 }; FREE];
    for i in 0..n {
        let f = &io.freedom[i];
        frees[i] = Free { j: (f.joint as usize).min(joints - 1), k: (f.k as usize).min(2), least: max(f.min, SHORT - PI), most: min(f.max, PI - SHORT), preferred: f.preferred };
    }
    let free = &frees[..n];
    let mut w = Walk { before: [[0.0; 4]; JOINTS], centre: [[0.0; 3]; JOINTS], last: [0.0; 4], half: [[0.0; 3]; JOINTS], spin: [[0.0; 3]; FREE] };
    let mut j = [[0.0f64; S]; FREE];
    let (mut goal, mut left, mut near) = ([[0.0; 3]; 2], f64::INFINITY, false);
    let (mut taken, mut still) = (0, false);
    let (mut steps, mut toward) = ([0.0; FREE], [0.0; FREE]);
    while taken < PASSES && !still {
        taken += 1;
        if !walk(&mut w, chain, angles, free) { return 1 }
        if taken == 1 {
            near = places(&w, chain, free, tasks, &mut goal);
            if io.unbend != 0.0 {
                let at = walked(&w, chain, tasks[0][0]);
                if unbent(&w, chain, free, angles, tasks[0][0], at, goal[0]) && !walk(&mut w, chain, angles, free) { return 1 }
            }
        }
        let at = walked(&w, chain, tasks[0][0]);
        let mut e = [0.0; S];
        e[..3].copy_from_slice(&sub(goal[0], at));
        let d = sub(tasks[0][1], at);
        left = hypot(d[0], d[1], d[2]);
        for c in 0..n { j[c][..3].copy_from_slice(&column(&w, c, free[c].j, at)) }
        if R == 5 {
            let at2 = walked(&w, chain, tasks[1][0]);
            let l = sub(at2, at);
            let long = hypot(l[0], l[1], l[2]);
            if !(long > 0.0) { return 2 }
            let s = 1.0 / long;
            let l = [l[0] * s, l[1] * s, l[2] * s];
            let flat = abs(l[1]) < abs(l[0]);
            let (px, py) = if flat { (0.0, 1.0) } else { (1.0, 0.0) };
            let along = px * l[0] + py * l[1] + 0.0 * l[2];
            let a = [px - l[0] * along, py - l[1] * along, 0.0 - l[2] * along];
            let long = hypot(a[0], a[1], a[2]);
            if !(long > 0.0) { return 2 }
            let s = 1.0 / long;
            let a = [a[0] * s, a[1] * s, a[2] * s];
            let b = [l[1] * a[2] - l[2] * a[1], l[2] * a[0] - l[0] * a[2], l[0] * a[1] - l[1] * a[0]];
            let g = sub(goal[1], at2);
            e[3] = g[0] * a[0] + g[1] * a[1] + g[2] * a[2];
            e[4] = g[0] * b[0] + g[1] * b[1] + g[2] * b[2];
            let d = sub(tasks[1][1], at2);
            left = max(left, hypot(d[0], d[1], d[2]));
            for c in 0..n {
                let v = column(&w, c, free[c].j, at2);
                j[c][3] = v[0] * a[0] + v[1] * a[1] + v[2] * a[2];
                j[c][4] = v[0] * b[0] + v[1] * b[1] + v[2] * b[2];
            }
        }
        if R == 6 && orient {
            let q = &w.last;
            let mut x = mul(&io.target, &[-q[0], -q[1], -q[2], q[3]]);
            if x[3] < 0.0 { for v in &mut x { *v *= -1.0 } }
            let half = hypot(x[0], x[1], x[2]);
            let angle = 2.0 * libm::atan2(half, x[3]);
            let s = if half > 1e-12 { angle / half / 1.0 } else { 0.0 };
            for i in 0..3 { e[3 + i] = x[i] * s * io.lever }
            left = max(left, hypot(e[3], e[4], e[5]));
            for c in 0..n { for i in 0..3 { j[c][3 + i] = w.spin[c][i] * io.lever } }
        }
        let damping = DAMPING * DAMPING + if near { GROWTH * norm(&e[..R]) } else { 0.0 };
        // An angle at an end of its range that the step would take past it has no part in the pass, and the step
        // is found again without it. Clamped after instead, the others move as though it had moved, and the
        // solve settles short of a place the arm can reach.
        let mut stuck = [false; FREE];
        let mut moving = n;
        loop {
            let (mut jj, mut a) = ([[0.0; S]; S], [[0.0; S]; S]);
            // J J' is its own transpose to the bit: each product is, and each sum is in one order.
            for r in 0..R { for c in r..R {
                let mut sum = 0.0;
                for k in 0..n { sum += j[k][r] * j[k][c] }
                jj[r][c] = sum; jj[c][r] = sum;
                a[r][c] = sum; a[c][r] = sum;
            } a[r][r] += damping; }
            let (mut y, mut z) = ([0.0; S], [0.0; S]);
            linear::<R>(&a, &e, &mut y);
            if moving > R && !near {
                for k in 0..n { toward[k] = if stuck[k] { 0.0 } else { PULL * (free[k].preferred - angles[free[k].j][free[k].k]) } }
                let mut p = [0.0; S];
                for r in 0..R { let mut sum = 0.0; for k in 0..n { sum += j[k][r] * toward[k] } p[r] = sum }
                // The pull less what J sees of it, by a projector damped as little as it can be: damped as the
                // step is, it would leak a share of the pull into the point's place.
                for r in 0..R { jj[r][r] += BLIND * BLIND }
                linear::<R>(&jj, &p, &mut z);
                for k in 0..n { steps[k] = across::<R>(&j[k], &y) + toward[k] - across::<R>(&j[k], &z) }
            } else { for k in 0..n { steps[k] = across::<R>(&j[k], &y) } }
            let mut more = false;
            for k in 0..n {
                if stuck[k] { continue }
                let f = &free[k];
                let angle = angles[f.j][f.k];
                if (angle <= f.least && steps[k] < 0.0) || (angle >= f.most && steps[k] > 0.0) {
                    stuck[k] = true; more = true; moving -= 1;
                    j[k] = [0.0; S];
                }
            }
            if !more { break }
        }
        let mut biggest = f64::NEG_INFINITY;
        for k in 0..n { biggest = max(biggest, abs(steps[k])) }
        let scale = min(1.0, TURN / biggest);
        let mut largest = 0.0;
        for k in 0..n {
            let f = &free[k];
            let was = angles[f.j][f.k];
            let now = max(f.least, min(f.most, was + scale * steps[k]));
            angles[f.j][f.k] = now;
            largest = max(largest, abs(now - was));
        }
        still = largest < TOLERANCE;
    }
    io.left = left; io.passes = taken as f64; io.still = still as u32 as f64;
    0
}

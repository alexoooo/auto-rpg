//! **The ground's wrench shared among what bears** (`prepareGroundWrench`, src/control/contact-wrench.ts,
//! which writes the problem and says what it is): the x that makes x' H x / 2 + g' x least while
//! C x + d >= 0.
//!
//! A primal active-set method (Nocedal and Wright 2006, "Numerical optimization", algorithm 16.3). The
//! working limits are held with equality; each step goes to the least there, or as far as a limit lets it,
//! which then joins them; at the least, the one that holds x back the wrong way leaves.
use crate::{abs, give, max, norm, take};

/// The most patches, and with them unknowns and limits, a sole's six and twenty-one.
const PATCHES: usize = 8;
const N: usize = 6 * PATCHES;
const LIMITS: usize = 21 * PATCHES;
/// The most rows of the equations a step solves. Working limits are independent, so there are no more than unknowns.
const S: usize = 2 * N;
/// The part of a limit's normal outside the working limits' span, relative to the normal, below which the limit is
/// taken to depend on them: rounding, a numeric setting.
const DEPENDENT: f64 = 1e-9;

/// What the host writes and reads, every field a 64-bit float. `contact-wrench.ts` has the same layout by offsets.
/// A row of `h` and of `c` is `n` long; `x` is a start that meets every limit, then the answer.
#[repr(C)]
pub struct Io { n: f64, limits: f64, g: [f64; N], d: [f64; LIMITS], x: [f64; N], h: [f64; N * N], c: [f64; LIMITS * N] }

/// The equations of one list of working limits, factored: `lu`'s rows are `n` and their count long, in the order
/// `order` took them.
struct Factor { working: [usize; N], order: [usize; S], lu: [f64; S * S] }
/// What one problem keeps from a wrench to the next: `h` by columns; where each limit's numbers begin and end; each limit's
/// length, negative until it is asked; and a factor for each count of working limits, once made (`made`).
struct Kept {
    columns: [f64; N * N], from: [usize; LIMITS], to: [usize; LIMITS], length: [f64; LIMITS],
    made: [bool; N + 1], factors: [Factor; N + 1],
}

static mut IO: Io = unsafe { core::mem::zeroed() };
static mut KEPT: Kept = unsafe { core::mem::zeroed() };
static mut BASIS: Basis = unsafe { core::mem::zeroed() };
#[no_mangle] pub extern "C" fn share_io() -> *mut Io { &raw mut IO }
#[no_mangle] pub extern "C" fn share_size() -> usize { core::mem::size_of::<Io>() / 8 }

fn counts(io: &Io) -> (usize, usize) { ((io.n as usize).min(N), (io.limits as usize).min(LIMITS)) }

/// Reads the `h` and `c` written: every wrench shared until the next call is of this problem.
#[no_mangle] pub extern "C" fn share_prepare() {
    let (io, kept) = unsafe { (&*(&raw const IO), &mut *(&raw mut KEPT)) };
    let (n, limits) = counts(io);
    for i in 0..n { for j in 0..n { kept.columns[j * n + i] = io.h[i * n + j] } }
    for c in 0..limits {
        let row = &io.c[c * n..(c + 1) * n];
        kept.from[c] = row.iter().position(|&v| v != 0.0).unwrap_or(n);
        kept.to[c] = row.iter().rposition(|&v| v != 0.0).map_or(0, |j| j + 1).max(kept.from[c]);
        kept.length[c] = -1.0;
    }
    kept.made.fill(false);
}

/// The factor of [H -C_W'; C_W 0] for the `working` limits, by elimination with partial pivoting.
fn factored<'a>(factor: &'a mut Factor, made: &mut bool, h: &[f64], c: &[f64], working: &[usize], n: usize) -> &'a Factor {
    let m = working.len();
    if *made && factor.working[..m] == *working { return factor }
    let size = n + m;
    let lu = &mut factor.lu[..size * size];
    for i in 0..n { lu[i * size..i * size + n].copy_from_slice(&h[i * n..(i + 1) * n]) }
    for (r, &limit) in working.iter().enumerate() {
        let row = &c[limit * n..(limit + 1) * n];
        for i in 0..n { lu[i * size + n + r] = -row[i] }
        let at = (n + r) * size;
        lu[at..at + n].copy_from_slice(row);
        lu[at + n..at + size].fill(0.0);
    }
    factor.working[..m].copy_from_slice(working);
    for i in 0..size { factor.order[i] = i }
    for k in 0..size {
        let mut pivot = k;
        for r in k + 1..size { if abs(lu[r * size + k]) > abs(lu[pivot * size + k]) { pivot = r } }
        let (above, below) = lu.split_at_mut((k + 1) * size);
        let top = &mut above[k * size..];
        if pivot != k {
            factor.order.swap(k, pivot);
            top.swap_with_slice(&mut below[(pivot - k - 1) * size..(pivot - k) * size]);
        }
        for row in below.chunks_exact_mut(size) {
            let f = row[k] / top[k];
            row[k] = f;
            if f != 0.0 { take(&mut row[k + 1..], f, &top[k + 1..]) }
        }
    }
    *made = true;
    factor
}

/// The factor's equations solved for `rhs`, into `solution`.
fn solved(factor: &Factor, rhs: &[f64], solution: &mut [f64]) {
    let size = rhs.len();
    for (r, row) in factor.lu[..size * size].chunks_exact(size).enumerate() {
        let mut sum = rhs[factor.order[r]];
        for c in 0..r { if row[c] != 0.0 { sum -= row[c] * solution[c] } }
        solution[r] = sum;
    }
    for (r, row) in factor.lu[..size * size].chunks_exact(size).enumerate().rev() {
        let mut sum = solution[r];
        for k in r + 1..size { sum -= row[k] * solution[k] }
        solution[r] = sum / row[r];
    }
}

/// An orthonormal basis of the span of the first `built` working limits (modified Gram-Schmidt): `count[r]` vectors span
/// the first `r`, a limit that depends on those before it adding none.
struct Basis { built: usize, count: [usize; N + 1], vectors: [[f64; N]; N] }
impl Basis {
    /// `row` less its part in the first `count` vectors.
    fn rest(&self, row: &[f64], count: usize) -> [f64; N] {
        let n = row.len();
        let mut rest = [0.0; N];
        rest[..n].copy_from_slice(row);
        for e in &self.vectors[..count] {
            let mut dot = 0.0;
            for j in 0..n { dot += e[j] * rest[j] }
            take(&mut rest[..n], dot, &e[..n]);
        }
        rest
    }
}

/// Shares the wrench whose `g` is written: `x` from its start to the answer.
#[no_mangle] pub extern "C" fn share_solve() {
    let (io, kept, basis) = unsafe { (&mut *(&raw mut IO), &mut *(&raw mut KEPT), &mut *(&raw mut BASIS)) };
    let (n, limits) = counts(io);
    let (h, c, d, g) = (&io.h[..n * n], &io.c[..limits * n], &io.d[..limits], &io.g[..n]);
    let x = &mut io.x[..n];
    let mut working = [0; N];
    let mut active = [false; LIMITS];
    let mut m = 0;
    basis.built = 0;
    // After a full step x is the least among the working limits, and the next step is rounding: its multipliers decide.
    let mut settled = false;
    for _ in 0..8 * (n + limits) {
        let size = n + m;
        let (mut rhs, mut solution) = ([0.0; S], [0.0; S]);
        rhs[..n].copy_from_slice(g);
        for j in 0..n { give(&mut rhs[..n], x[j], &kept.columns[j * n..(j + 1) * n]) }
        for v in &mut rhs[..n] { *v = -*v }
        solved(factored(&mut kept.factors[m], &mut kept.made[m], h, c, &working[..m], n), &rhs[..size], &mut solution[..size]);
        let (p, multipliers) = solution[..size].split_at(n);
        if settled || norm(p) <= 1e-12 * (1.0 + norm(x)) {
            settled = false;
            let (mut worst, mut least) = (m, -1e-12);
            for (r, &l) in multipliers.iter().enumerate() { if l < least { least = l; worst = r } }
            if worst == m { return }
            active[working[worst]] = false;
            working.copy_within(worst + 1..m, worst);
            basis.built = basis.built.min(worst);
            m -= 1;
            continue;
        }
        // As far along p as the limits not working allow. A step of rounding's size has rounding's direction, and can seem to
        // move toward a limit that is a combination of the working ones; taken among them, it makes the next solve singular.
        // So a limit blocks only if it is independent of them, which is decided from the limits alone.
        let (mut step, mut blocking) = (1.0, limits);
        for l in 0..limits {
            if active[l] { continue }
            let row = &c[l * n..(l + 1) * n];
            let (mut along, mut at) = (0.0, d[l]);
            for j in kept.from[l]..kept.to[l] {
                along += row[j] * p[j];
                at += row[j] * x[j];
            }
            if along >= 0.0 { continue }
            let t = max(0.0, -at / along);
            if t >= step { continue }
            let length = &mut kept.length;
            let mut long = |l: usize| {
                if length[l] < 0.0 { length[l] = norm(&c[l * n..(l + 1) * n]) }
                length[l]
            };
            while basis.built < m {
                let (r, limit) = (basis.built, working[basis.built]);
                let count = basis.count[r];
                let rest = basis.rest(&c[limit * n..(limit + 1) * n], count);
                let size = norm(&rest[..n]);
                let adds = size > DEPENDENT * long(limit);
                if adds { for j in 0..n { basis.vectors[count][j] = rest[j] / size } }
                basis.count[r + 1] = count + adds as usize;
                basis.built += 1;
            }
            if !(norm(&basis.rest(row, basis.count[m])[..n]) > DEPENDENT * long(l)) { continue }
            step = t;
            blocking = l;
        }
        give(x, step, p);
        if blocking < limits {
            working[m] = blocking;
            active[blocking] = true;
            m += 1;
        } else { settled = true }
    }
}

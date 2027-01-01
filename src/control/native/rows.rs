//! **The body's accelerations** (`solveRows`, src/control/solve.ts, which says what the rows are): the x that
//! makes the sum over the rows of w (A x - y)^2, and `damping` |x|^2, least, the columns known held.
//!
//! The unknowns' normal equations are made and solved by Cholesky. Only the upper triangle is kept, so the
//! column a step takes from the rest lies end to end.
use crate::{give, sqrt, take};

/// The most columns and rows it holds.
const SIZE: usize = 48;
const ROWS: usize = 512;

/// What the host writes and reads, every field a 64-bit float. `solve.ts` has the same layout by offsets.
/// A row of `a` is `size` long; `known` is no number where the column is unknown; `x` is every column's answer.
#[repr(C)]
pub struct Io {
    rows: f64, size: f64, damping: f64,
    y: [f64; ROWS], w: [f64; ROWS],
    known: [f64; SIZE], x: [f64; SIZE],
    a: [f64; ROWS * SIZE],
}

static mut IO: Io = unsafe { core::mem::zeroed() };
/// The normal equations' upper triangle, then its factor.
static mut U: [[f64; SIZE]; SIZE] = [[0.0; SIZE]; SIZE];
#[no_mangle] pub extern "C" fn rows_io() -> *mut Io { &raw mut IO }
#[no_mangle] pub extern "C" fn rows_size() -> usize { core::mem::size_of::<Io>() / 8 }

#[no_mangle] pub extern "C" fn rows_solve() {
    let (io, u) = unsafe { (&mut *(&raw mut IO), &mut *(&raw mut U)) };
    let (rows, size) = ((io.rows as usize).min(ROWS), (io.size as usize).min(SIZE));
    let known = &io.known[..size];
    let mut unknown = [0; SIZE];
    let mut m = 0;
    for c in 0..size { if known[c].is_nan() { unknown[m] = c; m += 1 } }
    let unknown = &unknown[..m];
    for i in 0..m { u[i][i..m].fill(0.0) }
    let mut g = [0.0; SIZE];
    for r in 0..rows {
        let row = &io.a[r * size..(r + 1) * size];
        let weight = io.w[r];
        let mut target = io.y[r];
        for c in 0..size { if !known[c].is_nan() && row[c] != 0.0 { target -= row[c] * known[c] } }
        // The row on the unknowns, and the same weighed; it has nothing before `first` or from `end` on.
        let (mut v, mut weighed) = ([0.0; SIZE], [0.0; SIZE]);
        let (mut first, mut end) = (m, 0);
        for i in 0..m {
            let value = row[unknown[i]];
            v[i] = value;
            weighed[i] = weight * value;
            if value != 0.0 { first = first.min(i); end = i + 1 }
        }
        for i in first..end {
            if v[i] == 0.0 { continue }
            g[i] += weighed[i] * target;
            give(&mut u[i][i..end], v[i], &weighed[i..end]);
        }
    }
    for i in 0..m { u[i][i] += io.damping }
    // Each step finishes row k of the factor and takes its part from every row below, and from what is asked.
    for k in 0..m {
        let (above, below) = u.split_at_mut(k + 1);
        let top = &mut above[k][..m];
        let pivot = sqrt(top[k]);
        top[k] = pivot;
        for v in &mut top[k + 1..] { *v /= pivot }
        for i in k + 1..m { take(&mut below[i - k - 1][i..m], top[i], &top[i..]) }
        g[k] /= pivot;
        let f = g[k];
        take(&mut g[k + 1..m], f, &top[k + 1..]);
    }
    for i in (0..m).rev() {
        let mut sum = g[i];
        for k in i + 1..m { sum -= u[i][k] * g[k] }
        g[i] = sum / u[i][i];
    }
    io.x[..size].copy_from_slice(known);
    for i in 0..m { io.x[unknown[i]] = g[i] }
}

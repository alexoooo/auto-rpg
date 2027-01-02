//! **Motor control's solvers**: the reach (`reach.rs`), the body's accelerations by least squares (`rows.rs`)
//! and the ground's wrench shared among what bears (`share.rs`); and what a stroke goes through of a body
//! (`sweep.rs`), which a swing is chosen by. `npm run native` builds them into one
//! WebAssembly, `solvers.bin`, which `src/control/solvers.ts` loads.
//!
//! Their arithmetic is JavaScript's: 64-bit floats, no fused operations, and fdlibm's tangent and
//! arctangent, which `libm` has as `src/core/math/real.ts` has them. Each was written from the TypeScript it
//! took the place of and gives its answers to the bit: a sum is taken in the order it was, and only what
//! does not depend on an order is done two at a time.
//!
//! Each has its `Io`: the host writes a question there, calls, and reads the answer there.
#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

mod reach;
mod rows;
mod share;
mod sweep;

use core::arch::wasm32::*;
#[inline(always)] fn sqrt(x: f64) -> f64 { f64x2_extract_lane::<0>(f64x2_sqrt(f64x2_splat(x))) }
// WebAssembly's own minimum and maximum treat signed zeros and what is no number as JavaScript's do.
#[inline(always)] fn max(a: f64, b: f64) -> f64 { f64x2_extract_lane::<0>(f64x2_max(f64x2_splat(a), f64x2_splat(b))) }
#[inline(always)] fn min(a: f64, b: f64) -> f64 { f64x2_extract_lane::<0>(f64x2_min(f64x2_splat(a), f64x2_splat(b))) }
#[inline(always)] fn abs(x: f64) -> f64 { f64::from_bits(x.to_bits() & !(1 << 63)) }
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
/// `to` less `f` times `row`, entry by entry.
#[inline(always)] fn take(to: &mut [f64], f: f64, row: &[f64]) { for (t, r) in to.iter_mut().zip(row) { *t -= f * r } }
/// `to` and `f` times `row`, entry by entry.
#[inline(always)] fn give(to: &mut [f64], f: f64, row: &[f64]) { for (t, r) in to.iter_mut().zip(row) { *t += f * r } }

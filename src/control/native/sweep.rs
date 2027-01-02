//! **What a stroke goes through of a body** (src/skills/perception/sweep.ts, which writes both and says what they are): where
//! the lines its points draw from each sample to the next first enter each part.
//!
//! A part moves on evenly and does not turn, so a stroke is straight in its frame too: its points are taken there
//! once, and each line asked of each collider there. A capsule's entry is its cylinder's or an end's; a hull's is
//! where the line has come inside all its planes. What passes a part by is told from a ball round each sample's points.
use crate::{max, min, norm, sqrt};

const PARTS: usize = 32;
const SOLIDS: usize = 64;
const PLANES: usize = 8192;
const SAMPLES: usize = 64;
const POINTS: usize = 32;
/// How far clear of a part a line is to pass for it not to be tried, m: more than any rounding.
const CLEAR: f64 = 1e-9;

type V = [f64; 3];

/// A part's place, turn and speed, the most its surface is from its place, and how many of the solids are its own.
#[repr(C)] #[derive(Clone, Copy)]
struct Part { position: V, rotation: [f64; 4], velocity: V, bound: f64, solids: f64 }
/// A collider in its part's frame: a hull of so many of the planes, or, of none, a capsule.
#[repr(C)] #[derive(Clone, Copy)]
struct Solid { planes: f64, bound: f64, a: V, b: V, radius: f64 }
#[repr(C)] #[derive(Clone, Copy)]
struct Plane { normal: V, offset: f64 }
/// Where a part is first entered: which part, by which point, on the way from which sample; where, the surface's way out
/// there, when, how fast into it, and how the point goes past it.
#[repr(C)] #[derive(Clone, Copy)]
struct Crossing { part: f64, point: f64, sample: f64, at: V, normal: V, time: f64, closing: f64, going: V }

/// What the host writes and reads, every field a 64-bit float. `sweep.ts` has the same layout by offsets. A sample has
/// `points` of `at`. `found` is how many crossings there are, or -1 for a stroke that begins inside a part.
#[repr(C)]
pub struct Io {
    parts: f64, samples: f64, points: f64, found: f64,
    part: [Part; PARTS], solid: [Solid; SOLIDS], plane: [Plane; PLANES],
    time: [f64; SAMPLES], at: [V; SAMPLES * POINTS], crossing: [Crossing; PARTS],
}
/// The stroke as a part has it: each point where it is beside the part as the part goes on, and in the part's frame.
struct Kept { beside: [V; SAMPLES * POINTS], local: [V; SAMPLES * POINTS] }

static mut IO: Io = unsafe { core::mem::zeroed() };
static mut KEPT: Kept = unsafe { core::mem::zeroed() };
#[no_mangle] pub extern "C" fn sweep_io() -> *mut Io { &raw mut IO }
#[no_mangle] pub extern "C" fn sweep_size() -> usize { core::mem::size_of::<Io>() / 8 }

#[inline(always)] fn add(a: V, b: V) -> V { [a[0] + b[0], a[1] + b[1], a[2] + b[2]] }
#[inline(always)] fn sub(a: V, b: V) -> V { [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
#[inline(always)] fn scale(a: V, s: f64) -> V { [a[0] * s, a[1] * s, a[2] * s] }
#[inline(always)] fn dot(a: V, b: V) -> f64 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
/// `Vector3.applyRotationQuaternionToRef`.
#[inline(always)] fn turned([vx, vy, vz]: V, [qx, qy, qz, qw]: [f64; 4]) -> V {
    let (tx, ty, tz) = (2.0 * (qy * vz - qz * vy), 2.0 * (qz * vx - qx * vz), 2.0 * (qx * vy - qy * vx));
    [vx + qw * tx + qy * tz - qz * ty, vy + qw * ty + qz * tx - qx * tz, vz + qw * tz + qx * ty - qy * tx]
}
/// Whether the line `from` to `to` keeps further than `bound` from the origin.
#[inline(always)] fn passes(bound: f64, from: V, to: V) -> bool {
    let way = sub(to, from);
    let span = dot(way, way);
    let along = if span > 0.0 { max(0.0, min(1.0, -dot(from, way) / span)) } else { 0.0 };
    let near = add(from, scale(way, along));
    dot(near, near) > bound * bound
}

/// Whether `point` is on or inside a collider.
fn within(solid: &Solid, planes: &[Plane], point: V) -> bool {
    if !planes.is_empty() { return planes.iter().all(|plane| dot(plane.normal, point) <= plane.offset) }
    let (axis, offset) = (sub(solid.b, solid.a), sub(point, solid.a));
    let squared = dot(axis, axis);
    let projection = if squared != 0.0 { max(0.0, min(1.0, dot(offset, axis) / squared)) } else { 0.0 };
    let nearest = sub(offset, scale(axis, projection));
    dot(nearest, nearest) <= solid.radius * solid.radius
}

/// Where the line from `start`, outside a hull, to `finish` enters it, and the plane it does by.
fn hull_entry(planes: &[Plane], start: V, finish: V) -> Option<(V, V)> {
    let way = sub(finish, start);
    let (mut enter, mut leave, mut outside) = (0.0, 1.0, false);
    for plane in planes {
        let distance = plane.offset - dot(plane.normal, start);
        let speed = dot(plane.normal, way);
        if distance < 0.0 { outside = true }
        if speed == 0.0 { if distance < 0.0 { return None } }
        else if speed < 0.0 { enter = max(enter, distance / speed) }
        else { leave = min(leave, distance / speed) }
        if enter > leave { return None }
    }
    if !outside { return None }
    let at = add(start, scale(way, enter));
    let (mut nearest, mut normal) = (f64::NEG_INFINITY, [0.0; 3]);
    for plane in planes {
        let distance = dot(plane.normal, at) - plane.offset;
        if distance > nearest { nearest = distance; normal = plane.normal }
    }
    Some((at, normal))
}

/// Where the line from `start`, outside a capsule, to `finish` enters it, and the way out there.
fn capsule_entry(&Solid { a, b, radius, .. }: &Solid, start: V, finish: V) -> Option<(V, V)> {
    let way = sub(finish, start);
    let axis = sub(b, a);
    let (squared, offset) = (dot(axis, axis), sub(start, a));
    let mut first = f64::INFINITY;
    let mut entry = None;
    let roots = |a: f64, b: f64, c: f64| {
        let determinant = b * b - 4.0 * a * c;
        if a > 0.0 && determinant >= 0.0 { [(-b - sqrt(determinant)) / (2.0 * a), (-b + sqrt(determinant)) / (2.0 * a)] } else { [f64::NAN; 2] }
    };
    let mut accept = |t: f64, centre: V| {
        if !(t >= 0.0 && t <= 1.0 && t < first) { return }
        let p = add(start, scale(way, t));
        let n = sub(p, centre);
        if !(dot(n, way) < 0.0) { return }
        first = t;
        entry = Some((p, scale(n, 1.0 / norm(&n))));
    };
    if squared != 0.0 {
        let (along, speed) = (dot(offset, axis) / squared, dot(way, axis) / squared);
        let (radial, motion) = (sub(offset, scale(axis, along)), sub(way, scale(axis, speed)));
        for t in roots(dot(motion, motion), 2.0 * dot(radial, motion), dot(radial, radial) - radius * radius) {
            let position = along + t * speed;
            if position >= 0.0 && position <= 1.0 { accept(t, add(a, scale(axis, position))) }
        }
    }
    for (end, side) in [(a, -1.0), (b, 1.0)] {
        let offset = sub(start, end);
        for t in roots(dot(way, way), 2.0 * dot(offset, way), dot(offset, offset) - radius * radius) {
            let position = dot(sub(add(start, scale(way, t)), end), axis);
            if squared == 0.0 || side * position >= 0.0 { accept(t, end) }
        }
    }
    entry
}

/// A part's colliders, each with its planes.
struct Solids<'a> { solids: &'a [Solid], planes: &'a [Plane] }
impl<'a> Solids<'a> {
    #[inline(always)] fn each(&self) -> impl Iterator<Item = (&'a Solid, &'a [Plane])> {
        let mut rest = self.planes;
        self.solids.iter().map(move |solid| { let (own, after) = rest.split_at(solid.planes as usize); rest = after; (solid, own) })
    }
    fn contain(&self, point: V) -> bool { self.each().any(|(solid, planes)| within(solid, planes, point)) }
    /// The first entry from `start` to `finish`, world, `from` being where the one is beside the part: where, and the way out there.
    fn entry(&self, part: &Part, from: V, start: V, finish: V) -> Option<(V, V)> {
        let (mut best, mut distance) = (None, f64::INFINITY);
        for (solid, planes) in self.each() {
            if passes(solid.bound + CLEAR, start, finish) { continue }
            if within(solid, planes, start) { return None }
            let entry = if planes.is_empty() { capsule_entry(solid, start, finish) } else { hull_entry(planes, start, finish) };
            if let Some((at, normal)) = entry {
                let at = add(turned(at, part.rotation), part.position);
                let off = sub(at, from);
                let squared = dot(off, off);
                if squared < distance { distance = squared; best = Some((at, turned(normal, part.rotation))) }
            }
        }
        best
    }
}

/// Finds every part the stroke written goes through, each where it is first entered, the first first, those entered at once
/// in their own order; none where it begins inside one.
#[no_mangle] pub extern "C" fn sweep_cross() {
    let (io, kept) = unsafe { (&mut *(&raw mut IO), &mut *(&raw mut KEPT)) };
    let (samples, points) = ((io.samples as usize).clamp(1, SAMPLES), (io.points as usize).clamp(1, POINTS));
    let at = &io.at[..samples * points];
    let mut balls = [([0.0; 3], 0.0); SAMPLES];
    for (ball, of) in balls.iter_mut().zip(at.chunks_exact(points)) {
        let middle = scale(of.iter().fold([0.0; 3], |sum, &point| add(sum, point)), 1.0 / points as f64);
        *ball = (middle, sqrt(of.iter().fold(0.0, |most, &point| { let off = sub(point, middle); max(most, dot(off, off)) })));
    }
    let mut found = 0;
    let (mut solids, mut planes) = (&io.solid[..], &io.plane[..]);
    for (p, part) in io.part[..(io.parts as usize).min(PARTS)].iter().enumerate() {
        let (own, after) = solids.split_at(part.solids as usize);
        solids = after;
        let (faces, after) = planes.split_at(own.iter().map(|solid| solid.planes as usize).sum());
        planes = after;
        let own = Solids { solids: own, planes: faces };
        let [qx, qy, qz, qw] = part.rotation;
        let inverse = [-qx, -qy, -qz, qw];
        // Beside the part, a stroke's sample goes back by what the part has gone on.
        let back = |point: V, i: usize| add(point, scale(part.velocity, -io.time[i]));
        let mut placed = [false; SAMPLES];
        let mut place = |kept: &mut Kept, i: usize| if !placed[i] {
            placed[i] = true;
            for j in i * points..(i + 1) * points {
                kept.beside[j] = back(at[j], i);
                kept.local[j] = turned(sub(kept.beside[j], part.position), inverse);
            }
        };
        let middle = |i: usize| sub(back(balls[i].0, i), part.position);
        if !passes(balls[0].1 + part.bound + CLEAR, middle(0), middle(0)) {
            place(kept, 0);
            if kept.local[..points].iter().any(|&point| own.contain(point)) { io.found = -1.0; return }
        }
        for i in 1..samples {
            if passes(max(balls[i - 1].1, balls[i].1) + part.bound + CLEAR, middle(i - 1), middle(i)) { continue }
            place(kept, i - 1);
            place(kept, i);
            let (begins, dt) = (io.time[i - 1], io.time[i] - io.time[i - 1]);
            let mut first: Option<Crossing> = None;
            for k in 0..points {
                let (a, b) = ((i - 1) * points + k, i * points + k);
                let (from, to) = (kept.beside[a], kept.beside[b]);
                let Some((at, normal)) = own.entry(part, from, kept.local[a], kept.local[b]) else { continue };
                let way = sub(to, from);
                let span = dot(way, way);
                if span == 0.0 { continue }
                let time = begins + dt * dot(sub(at, from), way) / span;
                if first.is_some_and(|first| time >= first.time) { continue }
                first = Some(Crossing {
                    part: p as f64, point: k as f64, sample: i as f64, at: add(at, scale(part.velocity, time)), normal, time,
                    closing: -dot(way, normal) / dt, going: [way[0] / dt, way[1] / dt, way[2] / dt],
                });
            }
            let Some(first) = first else { continue };
            let after = io.crossing[..found].iter().rposition(|one| one.time <= first.time).map_or(0, |one| one + 1);
            io.crossing.copy_within(after..found, after + 1);
            io.crossing[after] = first;
            found += 1;
            break;
        }
    }
    io.found = found as f64;
}

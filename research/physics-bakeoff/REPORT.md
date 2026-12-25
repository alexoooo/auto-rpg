# Physics engines compared: Havok, MuJoCo, Rapier

**Rapier's SIMD build is the engine** (`physics-engine` in `SOURCES`): under one controller it was the only
one both true enough and fast enough. The harness and the raw results are in Git at `64615a39`.

**How they were read.** Each engine carried the Warrior's own segments under one controller at 120 Hz, with
no engine motor: a leg standing 10 s under the rest of the body, an arm swung and stopped, a whole human
standing. The reference is MuJoCo at 16 sub-steps. *Clean* is what the reference reaches: a standing
foot's spin under 0.01 rad/s, tilt 0.1°, drift 1 mm; a held elbow within 0.01 rad, jitter 0.01 rad/s.

| Engine | At | Result |
| --- | --- | --- |
| Rapier 0.21, SIMD | 1 sub-step, 16 iterations, 2 PGS, feet's inertia x100 | clean; the elbow within 0.001 rad; 23 standing humans in 3 ms a step; 1.1 MiB to load |
| Havok | 12 sub-steps, feet x300 | never clean; 9 humans in 3 ms |
| MuJoCo | RK4, 4 sub-steps | clean only so; cheaper settings lag a fast swing and reset themselves in a pile; a new body means a recompile |

- **Rapier's multibody joints** are unusable in 0.21.
- **No engine gains from threads in a browser**: MuJoCo's threaded build is slower by ten times or more.
- **The feet's inertia factor** is the controller's need, whatever the engine: without it even the reference
  diverges.
- **Not read**: weapons, strikes, contacts between fighters other than falling, any machine but one
  Windows desktop in Chrome and Node, and Jolt.

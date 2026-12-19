# Run trials, kept

Every trial change and reading script written for the man's run between 2026-12-11 and
2026-12-19 that was played in a trial copy and never committed. Nothing here is built, imported
or tested; it is kept so the work is not lost. What each trial showed is in
[the run plan](../../docs/plans/2026-12-11-run.md) and [the approaches](../../docs/approaches.md).

- `patches/`: whole-tree patches (`git apply`) that sat beside the repository as
  `../auto-rpg-<name>.patch`, 2026-12-15 to 2026-12-19. `auto-rpg-land25.patch` is commit
  4d30107de.
- `walk/`: what was under `.tmp/walk`: each `<name>.py` rewrites source lines to make one trial
  (run from the repository's root, its arguments the trial's values); `.sh` and `.cjs` play or
  read sets of trials; `sets-*.txt` list the drills of a five-set reading; `knee.py` and
  `foot.py` read a landing's knee, place and speed from a trace.

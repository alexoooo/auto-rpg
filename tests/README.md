# Tests

`npm test` runs every `*.test.mjs` below `tests/`, in some 20 s. A test here holds one of three things
that no fight, drill or fingerprint shows, and nothing else:

| Of | Where |
| --- | --- |
| **the layers**: what may import what, exact arithmetic, and citations and imports that resolve | `core-boundary`, `documents`, `script-links` |
| **saving and replay**: what is saved, loaded and played on is the same to the bit | `minds/contract`, `runtime-data` |
| **data that does not load**: a character or a Mind's config that cannot be is refused, saying why | `runtime-data` |

How a fighter moves, strikes or chooses is read by [the table](../docs/reference/the-table.md), the hub and
[the fingerprint](../docs/recipes/code.md#state-and-saves); a screen by looking at it. None of them gets a
test, nor does a new weapon, body, skill or feature, a tuned number, or a script.

## The rules

- **Less is more.** A new test reproduces a failure seen, of one of the three kinds: its commit names the
  failure and the broken code on which it fails.
- **Every test says why it is there**, in a comment directly above it. One without fails the gate
  (`unjustifiedTests`, `scripts/documents.mjs`).
- **Test the contract**, never a tuned number or a last run's trajectory. Replay is held to exact equality.
- **A fixture that did not reach its case says so** before the asserts; bouts are capped.
- **A scanner's fixture is paired with its repository scan**: a clean repository alone cannot tell a working
  scanner from one that reports nothing.
- **Never green by relaxing**: no eased threshold, easier seed or regenerated expectation.

`harness/` is also what research scripts stand on: a body in a world (`core-stand.mjs`), the game's data
loaded for Node (`preload-data.mjs`), and what a step allocates (`step-allocation.mjs`).

# Working on Auto-RPG

> "we need to implement everything in the most simple and general way that we can"; "I don't want any
> ad-hoc hard-coded hacks." (the owner)

## Commands

```powershell
npm ci                    # the exact lockfile, never `install`
npm run dev               # http://localhost:5180, reloaded at every change to a source file
npm run play              # the same address, a copy of the game as it is now, which no change reloads
npm run check             # type-check
npm test                  # the gate
npm run build             # type-check, then the bundle
npm run pull:merge        # fetch, merge, validate, commit; resolve conflicts by meaning, stage only those files, then -- --continue
npm run hub               # http://localhost:5190; GET /tasks gives each task and its next steps
npm run evaluate -- table # the grid from saved results; plays nothing
npm run clean             # delete crash dumps, day-old .tmp/ work and saves past their budget
node scripts/fingerprint.mjs --json <file>   # what the game computes; --compare <file> after a change names every case it moved
node scripts/inventory.mjs --json <file>     # what each Mind reads to price a fight; --compare <file> likewise
```

## Limits

- **No push and no branch** unless the owner asks: a push to main publishes the game.
- **Each change is committed on main** before it is played or measured, its message naming the checks
  run and any failure left. One not yet proven is a setting the owner can pick in the game, its
  default unmoved. Never stash or commit unrelated work.
- **Nothing selectable, measured or collected is removed** without the owner's word, except a setting
  added only for a test, which goes once the test is read.
- **A change to a skill or a Mind is a task of the hub**, and the hub plays whatever research needs
  played. `.claude/settings.json` refuses those scripts in an agent's shell.
- **Work is on the fighters of `hub/focus.json` alone**, the owner's to change: the hub refuses any other, and nothing
  played outside it, a bench or a trial, is on another either.
- **Port 5180 may be the owner's**: never restart or kill it. Serve with `npm run preview` on another
  port, and stop it by its PID.
- **Temporary files go in `.tmp/<task>/`** and are deleted when the task lands.

## Checks

| Change | Checks |
| --- | --- |
| code | `npm run check`, `npm test` |
| browser code, assets, dependencies, build config | also `npm run build` and a look in a browser |
| what a config resolves to | also a look at the Arena with the mind editor open |
| what a skill or a Mind does, or its logic moved | also the fingerprint, each case it moves named; `--relay 127` where what it remembers changes |
| what a Mind reads to price a fight | also the inventory, each row it moves named |
| documents only | `node --test tests/documents.test.mjs`, `git diff --check` |

## Documents

| Before | Read |
| --- | --- |
| changing code | [the code recipe](docs/recipes/code.md), [the architecture](docs/architecture.md) |
| a skill, an Option or a body's control | [the skill recipe](docs/recipes/skill.md), its area in [the approaches](docs/approaches.md) |
| a training run | [training](docs/recipes/training.md) |
| Rapier, Babylon, a pointer, a browser check, worktrees | [the traps](docs/traps.md) |
| a test | [the test rules](tests/README.md) |
| a request to the hub that `GET /tasks` does not spell out | [the hub](docs/reference/hub.md) |

`docs/plans/` holds the work in hand, each plan deleted when it lands. `docs/reference/` holds what
the code cites.

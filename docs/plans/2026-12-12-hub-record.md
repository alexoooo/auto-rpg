# The hub's record leaves Git

**Begun 2026-12-12.** The owner, of a record of 245 MB committed whole at every fact: "we are
committing megabytes? that sounds totally broken"; "why do we need this in git at all? what
concrete benefit is this giving us? why not an uncommitted sqlite file?" Asked whether the hub's
working record should move to an uncommitted SQLite file, with one small committed file of the
frontier's fighters kept for the game: "yes to both" (the other, the trimmed record committed
now).

It is hub code, no skill and no Mind: begun when the [feet plan](2026-12-11-foot-placement.md)'s
fight reading of the new balance against the old is read, and landed before that plan goes on.

## What is known

- **The record is one file, read whole and committed whole.** `hub/log.jsonl` holds every fact, a
  line each. The hub parses all of it on every request (`facts`, `hub/server.mjs`) and commits it
  at every fact (`commit`, about 30 call sites in `hub/server.mjs` and `hub/skill.mjs`): 1,493
  commits of it on main.
- **It broke on 2026-12-12.** The feet plan's lapses readings kept every swing of every bout in
  their facts: 11.8 MB became 245 MB, 241 of it in 80 `lapses` facts. The hub took from 6 s to
  over 45 s a request on one core with 31 idle, and `.git` reached 4.9 GB, 3.8 of it loose copies
  of the file. `0aff84417` keeps a new reading's bouts beside the record and `6134c3f49` moved the old
  ones there: 4.6 MB, and the hub answers `/tasks` in 0.6 s.
- **The game bundles all of it.** `src/app/frontier.ts` imports `hub/log.jsonl?raw` and fits the
  ratings in the browser to list the Arena's frontier fighters (`frontierOf`): the build's main
  chunk was 11.8 MB on 2026-12-11, the record's size then. What it shows is each fighter's id,
  label, rating, compute and configuration (`FrontierFighter`).
- **What Git gave**: that frontier in the build; two machines' facts merged a line each
  (`merge=union`); the hub's doings as commit messages. 22 facts name a hub, one of them not this
  machine's.
- **Node 24 has SQLite built in** (`node:sqlite`): no dependency is added.

## What it becomes

- **One store, a SQLite file Git does not see** (`.cache/hub/record.sqlite`, its own `.gitignore`
  line, left by `npm run clean`). A fact is a row: when, its type, its task, its fighter, and the
  fact as JSON. A fact's bouts, a `tried`'s and a `lapses`' alike, are rows of a second table,
  named by their fact, read only when bouts are asked for: `.cache/lapses` goes.
- **One way in and out** (`hub/record.mjs`): append a fact; the facts, held in memory once read and
  added to on each append, since no pull brings a fact in any more, and handed out frozen; a
  fact's bouts. The hub's code keeps calling `facts()` and `record(fact)`; nothing else opens the
  file. What is worked out of every fact on each request (`pool`, `computeOf`, the ratings) is
  worked out once for the facts as they stand.
- **The hub commits no record.** `commit` keeps only the files it was given: a look's verdict and
  counts, as now; an agent's change is still committed to be measured (`repo.commit`). What the
  hub did is in its facts and on its page: a reading is read from `GET /tasks/<id>?full`, no
  longer from `git log`, and `npm run pull:merge` no longer finds the tree dirty under a running
  hub.
- **The frontier is a small file in Git** (`hub/frontier.json`): the frontier's fighters as the
  Arena shows them, a line each, in the order of their ids. The hub writes it when the frontier
  it reads from its record differs, and commits it then. `src/app/frontier.ts` reads it and fits
  nothing; the hub's page keeps reading the record.
- **One hub holds the record.** Another machine's hub starts from a copy of the file; two records
  are not merged. Kept fighters reach every machine by `hub/frontier.json`.
- **Nothing collected is lost.** Every fact of `hub/log.jsonl` and every reading's bouts is
  written into the store, counted, and read back the same before the file leaves the working
  tree; its last form stays in Git's history.

## Steps

1. **The store, and the record moved into it.** `hub/record.mjs`; a script run once writes every
   line of `hub/log.jsonl` and every `.cache/lapses` file into it. Done when the counts by type
   match, and `/tasks`, `/ratings`, `/frontier` and a `/lapses` reading answer the same from the
   store as from the file.
2. **The hub on the store.** `facts` and `record` go through it, `commit` drops the record,
   `hub/code.mjs`'s `notCode` names the frontier file, and `tests/hub-skill.test.mjs` reads a
   reading from the task where it read the record's commit message. Done when the hub starts and answers
   `/tasks` in under a second, a measure and a lapses reading are written and read back, and no
   commit of the hub's carries a record.
3. **The game on the frontier file.** The hub writes `hub/frontier.json`; `src/app/frontier.ts`
   reads it; `hub/log.jsonl`, its `merge=union` line, `.cache/lapses` and its `.gitignore` line go; the
   five links to the record (two in `docs/approaches.md`, three in the learned chooser's plan)
   name the commits that hold it; the comments of `hub/server.mjs` and `src/app/hub/facts.ts`
   say where the record is. Done when the Arena lists
   the same fighters with the same ratings as before, seen in a browser, and the build's main
   chunk no longer carries the record.
4. **Git packed once**, the hub idle: `git gc`. `.git`'s size before and after in the commit that
   ends the plan.

Checks: `npm run check`, `npm test`, `npm run build`, a look at the Arena in a browser. No
fingerprint: no Mind or skill is touched.

## Done when

The hub answers in under a second on the whole record, a hub fact adds no commit and no megabyte,
the game's build carries the frontier's fighters alone, and every fact and bout the record held
on 2026-12-12 is read back from the store.

Not in this plan: the frontier's fighters made again on today's code (after the feet plan, the
owner, 2026-12-12); two hubs' records merged; a change to what any fact holds.

# The Warrior's Mind settings, read in the hub

**Begun 2026-12-02**, to run overnight, unattended.

## The goal, in the owner's words

On 2026-12-02: "i want to attain a new record rating"; "I want to run overnight unattended"; of
the ways offered, the owner chose the Mind's settings tried in the hub, one preset a proposal. On
the cost of trying: "i want to avoid spending an hour+, and then it's not on the frontier, and
repeat for many wasted hours". On a run left to itself: "the problem with you doing the whole loop
is you tend to make up fake requirements and hallucinate".

The record is the highest rating in the hub (`GET /ratings`); at the start it is 1161, the
Warrior's `option-tuned` holding the authored run (`option-tuned-52e431`).

## The base

The base fighter is `option-tuned-52e431`'s configuration: the empty-handed man, his skills as in
the hub's record (`walk-run/authored` in place of `walk-run/walk-run`), the mind `option-tuned`
(`LEAN`, `src/entrants/option/mind.ts`). Every fighter here is that configuration with its `mind`
a new preset: `LEAN` with one or more settings changed, nothing else.

## How it is read

- **The hub decides**, by its instruction (`GET /tasks/ratings`), one proposal at a time; a fighter
  is read from the hub's numbers (`GET /ratings`, `/compute`, `/frontier`), never from memory or
  from a local match.
- **A setting raises the rating** where its fighter wins more than half of its bouts against the
  leader in the hub's record (`tried`'s `games`); a fighter that does becomes the leader. The
  leader is the base at the start. Ratings alone do not compare these fighters: each plays the
  frontier as it stands, mostly cheap fighters, so one that never met the leader can rate above it
  by beating weaker ones (read at `9110d41c9`: after initiative 0.5 led, eight presets rated 1159 to
  1179 above the base's 1132, each winning 6 or 7 of 22 against initiative 0.5, as the base won 7).
- **A bout replays exactly** (the same pair, gap and side give the same verdict, read at
  `80f73ef64`), so a fighter is proposed once: a second proposal against opponents it has played
  repeats the same bouts and the hub counts them again.
- **One fighter's rating moves by tens of points with its opponents**: the authored run read 22
  above Tuned and level after a rematch. The run reports each reading as the hub gives it and
  decides nothing beyond the rules here; the owner reads the table in the morning.
- **A preset enters the way the others are**: in `OPTION_PRESETS`, offered, labelled with what it
  changes (for example "Tuned, aggression 5"), its id `option-tuned-<setting>-<value>`; a round's
  presets in one commit on main before any of them is proposed, checked by `npm run check`,
  `npm test`, `npm run build` and a headless look at the Arena with the mind editor open on one of
  them. Every preset stays, whatever it reads: nothing selectable is removed without the owner's
  word.
- **The hub is the owner's**: never restarted or stopped. Where it is down or a proposal fails,
  the run ends and reports.

## Rounds

**Round 1**: each setting alone, each value its own preset, the rest `LEAN`'s:

| Setting | `LEAN` | Tried |
| --- | --- | --- |
| `chooser.objective.aggression` | 4 | 3, 5, 6 |
| `chooser.objective.initiative` | 0.3 | 0.15, 0.5 |
| `chooser.best` | 0 | 0.5, 1 |
| `chooser.runs` | 10 | 5, 20 |
| `chooser.carry` | 0.5 | 0.25, 0.75 |
| `chooser.keeps` | 0.5 | 0.25, 0.75 |
| `rethink` (s) | 0.1 | 0.05, 0.2 |
| `rate` (Hz) | 20 | 10, 40 |

A value the game refuses (the hub's `refused`) is written as such and the round goes on.

**Round 2**: for each setting with a value that raised the rating, one more step past its best
value in the same direction (as the steps above), where the game takes it; then one preset with
every setting at its best value read so far.

**Round 3 and on**: around the best fighter so far, each setting it changed one step either way,
the rest kept. The run ends when a round raises no fighter above the best one before it, or when
every value a round would try is tried.

## Where it stops

- a round raises nothing above the best before it, or has nothing left to try: the run ends;
- the hub is down, or a proposal fails: the run ends;
- either way it reports a table: each fighter, what it changed, its rating and compute as the hub
  gives them, the record at the start and at the end.

## Readings

Each round's table goes here, with its commit.

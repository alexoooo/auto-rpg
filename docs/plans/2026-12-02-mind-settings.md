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

**Round 1**, its presets committed at `5a8550c23`, proposed by its instruction one at a time and
read at `771fd980a`. Each fighter's rating is the one the hub gave right after it played, its
compute the hub's (times the no-op mind's); its bouts are those against the leader as it played
(won, drawn, lost), the base (`option-tuned-52e431`) until one beat it:

| Changed | Fighter | Rating | Compute | Against the leader |
| --- | --- | --- | --- | --- |
| aggression 3 | `option-tuned-aggression-3-d0a540` | 1137 | 4.33× | 11–0–11 against the base |
| aggression 5 | `option-tuned-aggression-5-7a2dda` | 1129 | 4.36× | 11–0–11 against the base |
| aggression 6 | `option-tuned-aggression-6-a8478c` | refused | | "aggression: a number from 1 to 5" |
| initiative 0.15 | `option-tuned-initiative-0.15-0e06f1` | 1069 | 3.92× | 8–0–14 against the base |
| initiative 0.5 | `option-tuned-initiative-0.5-bbf583` | 1152 | 3.08× | 15–0–7 against the base: **raised**, the leader |
| best 0.5 | `option-tuned-best-0.5-5a69d2` | 1160 | 3.31× | 7–0–15 against the leader |
| best 1 | `option-tuned-best-1-6c1142` | 1169 | 3.41× | 7–0–15 against the leader |
| runs 5 | `option-tuned-runs-5-9459a0` | 1163 | 3.91× | 6–0–16 against the leader |
| runs 20 | `option-tuned-runs-20-ce3feb` | 1163 | 4.17× | 7–0–15 against the leader |
| carry 0.25 | `option-tuned-carry-0.25-6e548e` | 1163 | 4.24× | 7–0–15 against the leader |
| carry 0.75 | `option-tuned-carry-0.75-168c46` | 1159 | 4.22× | 7–0–15 against the leader |
| keeps 0.25 | `option-tuned-keeps-0.25-8113ee` | 1171 | 4.18× | 6–0–16 against the leader |
| keeps 0.75 | `option-tuned-keeps-0.75-9b2e14` | 1179 | 4.19× | 6–0–16 against the leader |
| rethink 0.05 | `option-tuned-rethink-0.05-f995a1` | 1136 | 4.51× | 10–0–12 against the leader |
| rethink 0.2 | `option-tuned-rethink-0.2-440213` | 970 | 3.60× | 7–0–15 against the leader |
| rate 10 | `option-tuned-rate-10-6fbed4` | 1068 | 4.31× | 8–1–13 against the leader |
| rate 40 | `option-tuned-rate-40-ac083e` | 1113 | 4.52× | 6–0–16 against the leader |

Raised: initiative 0.5 alone, which beat the base 15–7 and leads. The record was 1161 at the
start (the base); after round 1 it is 1200, the leader's (`GET /ratings` at `771fd980a`), the base
at 1132. Aggression 6 stays offered in the game, which refuses it on the Warrior.

**Round 2**, its preset committed at `72310aeed`, read at `1d389bb9f`. Round 1 raised initiative
alone; its step past 0.5 as round 1's went up (+0.2) is 0.7, which the game refuses (initiative
from 0 to 0.6), so the step tried is the game's limit, 0.6. Every setting at its best read so far
is initiative 0.5 alone, already played.

| Changed | Fighter | Rating | Compute | Against the leader |
| --- | --- | --- | --- | --- |
| initiative 0.6 | `option-tuned-initiative-0.6-958c63` | 1046 | 2.89× | 8–0–14 against `option-tuned-initiative-0.5-bbf583` |

Round 2 raised nothing above the best before it, so **the run ended there** ("Where it stops"),
with no round 3. The record was 1161 at the start, the base's (`option-tuned-52e431`); at the end
it is 1196, `option-tuned-initiative-0.5-bbf583` ("Tuned, initiative 0.5": `option-tuned` with a
blow's worth falling by 0.5 a second along a line in place of 0.3), at 3.08× the no-op mind's
compute against the base's 4.08×; the base is at 1132 (`GET /ratings`, `GET /compute` at
`1d389bb9f`).

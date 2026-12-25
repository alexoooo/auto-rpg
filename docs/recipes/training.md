# Training a skill's learned actor

`research/run-train.py` (PPO) against `research/run-learning-server.mjs`, once
[the skill](skill.md) works by its authored code. The server trains a gait's actor and a mind learnt
whole. It trains no strike's: trained on its drill, a strike's actor raised the drill and left its
fights unmoved.

- **Authored first.** The server refuses to start until the authored part alone passes half its
  drill's trials (`ALONE_FLOOR`, `research/look-gate.mjs`). Past half, authored work goes on toward
  two-thirds of the trained skill's pass share (`ALONE_AIM`) while any authored idea is left:
  training is slow.
- **One actor, one environment**, the controller under it fixed while it trains. A weak phase gets
  more episodes, never a second actor.

## Before the first run

1. **Name the value and its development cases**, taken from the game: 8 or more a phase, none a
   training episode's exact start.
2. **Read the seed's baseline** on those cases.
3. **A changed body, observation, action, timing or controller makes a seed, not a reading**: retrain
   it 2 to 5 M decisions (`--start`, `--start-layout`, `--critic-first`; inputs added under
   `--freeze-normalization`).
4. **Starts are reached states**, warm-ups played and cached; never a set velocity or pose.
5. **The reward is the value the checkpoints are ranked by.** An episode ended by a fall is charged
   the rest of its value.
6. **The seed reproduces the game step for step** in the environment (`research/learner-adapter.mjs`).

## The run

```powershell
.tools/ai-lab-venv/Scripts/python.exe research/run-train.py --config .tmp/<task>/<run>/config.json --output .tmp/<task>/<run>
```

- **The defaults** (256 hidden, learning rate 3e-4, 20 M decisions, a checkpoint every 1 M) change
  only for a named reason.
- **Slower than 1 M decisions in 45 minutes is profiled first** (`--profile`).
- **Not judged before 2 M decisions.** One run asks one question.
- **Stages add phases in order**, each resuming the last one's checkpoint with its episodes kept in the
  mix. A stage opens only when some of its cases succeed.
- **A plateau is 5 M decisions without a kept gain.** Check the environment first: most failed runs
  were its defects.

## Choosing a checkpoint

1. **Play every kept checkpoint on the development cases** and take the best by the value, often not
   the last. Training return never chooses, and the held-out cases are played once, on the chosen one.
2. **Install it with its own predictor and play it in the game.** The writer refuses one whose
   authored part alone is under two-thirds of it, unless a plan lists the skill under "Authored work
   open" (`installShares`).
3. **Polish** it for 2 to 5 M decisions at `--lr 1e-4`.

## Copying a network small

A trained network is shipped as a copy of 8 KB or less (`tests/runtime-data.test.mjs`), made once the
skill is kept:

1. **Trace its decisions in bouts, not in its drill**: some 30,000 of `motion.learner.inputs` and
   `.outputs`.
2. **Fit one layer of 64 units to its answers**, on those decisions and on three more of each moved by
   .3 of an input's spread: 20,000 steps of 1,024 at a rate from .004 to nothing by a cosine, each
   answer weighed by its joint's speed limit squared, inputs centred, scaled and clipped at 5, weights
   in 8 bits a row (`eightBits`).
3. **Judge it in bouts beside the network**, 300 on the same starts on two setups: one setup alone has
   misled. How closely it copies the pushes only picks what is played.

## What to keep

`research/runs/<task>/` keeps what a later run reads (a chosen `model-<n>.zip`, `normalize-<n>.pkl`,
`policy-<n>.json`, `layout.json`, config) and a README naming each file. It is outside Git, and
`npm run clean` lists its strays. The cached starts (`.cache/starts/`) hold the minds' memory as saved:
move them aside with a change to it.

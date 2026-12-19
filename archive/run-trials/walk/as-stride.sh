# The worktree's run/balance played as run/stride, so the run-balance task's probes read the stride (beside probe-2fadc8dd64b0).
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
sed -i 's/  "balance": (body: Body, config: RunConfig) => made(body, onBalance(config), BALANCE_SETTLED, true),/  "balance": (body: Body, config: RunConfig) => made(body, onBalance(config, STRIDE_PUSH), BALANCE_SETTLED, true, true),/' src/skills/locomotion/run/index.ts
grep -c 'made(body, onBalance(config, STRIDE_PUSH), BALANCE_SETTLED, true, true)' src/skills/locomotion/run/index.ts

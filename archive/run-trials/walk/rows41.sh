cd /c/Users/ostro/RustroverProjects/auto-rpg
for k in 0.6 0.55 0.5; do
bash .tmp/walk/replay.sh "hold from $k not slowing" "sed -i 's/  if (held || flies \&\& tau >= RUN_HOLD) {/  if (held || flies \&\& !slowing \&\& tau >= RUN_HOLD) {/' src/control/balance/swing.ts && sed -i 's/^export const RUN_HOLD = 0.6;/export const RUN_HOLD = $k;/' src/control/balance/tuning.ts && grep -q '!slowing && tau' src/control/balance/swing.ts && grep -q 'RUN_HOLD = $k;' src/control/balance/tuning.ts"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

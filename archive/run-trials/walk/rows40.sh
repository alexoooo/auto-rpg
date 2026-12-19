cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "0.5 0" "0.5 -0.2" "0.4 -0.2" "0.5 -0.4"; do set -- $v
bash .tmp/walk/replay.sh "hold from $1 once falling past $2" "sed -i 's/  if (held || flies \&\& tau >= RUN_HOLD) {/  if (held || flies \&\& (tau >= RUN_HOLD || tau >= $1 \&\& reading.velocity.y < $2)) {/' src/control/balance/swing.ts && grep -q 'tau >= $1 &&' src/control/balance/swing.ts"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "stop: the walk takes it at the order" "sed -i 's/        \&\& (along > top || wanted > top);/        \&\& wanted > top;/' src/control/balance/step.ts"
bash .tmp/walk/replay.sh "stop: the walk takes it under its top + 0.5" "sed -i 's/        \&\& (along > top || wanted > top);/        \&\& (along > top + 0.5 || wanted > top);/' src/control/balance/step.ts"
bash .tmp/walk/replay.sh "stop: the walk takes it under its top + 1" "sed -i 's/        \&\& (along > top || wanted > top);/        \&\& (along > top + 1 || wanted > top);/' src/control/balance/step.ts"
powershell -NoProfile -Command "Get-Date -Format HH:mm"

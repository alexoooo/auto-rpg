cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "stop: lead less 0.05 s per m/s short" "L=0.05 python ../auto-rpg/.tmp/walk/stoplead.py"
bash .tmp/walk/replay.sh "stop: lead less 0.1 s per m/s short" "L=0.1 python ../auto-rpg/.tmp/walk/stoplead.py"
bash .tmp/walk/replay.sh "stop: lead less 0.1 s per m/s short, the walk under top + 1" "L=0.1 TOP=1 python ../auto-rpg/.tmp/walk/stoplead.py"
bash .tmp/walk/replay.sh "stop: the walk under top + 1.5" "sed -i 's/        \&\& (along > top || wanted > top);/        \&\& (along > top + 1.5 || wanted > top);/' src/control/balance/step.ts"
powershell -NoProfile -Command "Get-Date -Format HH:mm"

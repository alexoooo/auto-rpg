cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "the walk slowing does not follow the body past its top" "python ../auto-rpg/.tmp/walk/nofollow.py"
bash .tmp/walk/replay.sh "brake 0.3 on the planted stop" "sed -i 's/brake: 0.2 }/brake: 0.3 }/' src/control/balance/step.ts"
powershell -NoProfile -Command "Get-Date -Format HH:mm"

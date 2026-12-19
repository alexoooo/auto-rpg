cd /c/Users/ostro/RustroverProjects/auto-rpg
for k in 2 4 0.5; do bash .tmp/walk/replay.sh "stop turns pitch back x$k" "K=$k python ../auto-rpg/.tmp/walk/stopback.py"; done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

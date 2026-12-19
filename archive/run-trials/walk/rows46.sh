cd /c/Users/ostro/RustroverProjects/auto-rpg
for k in 0.005 0.01 0.02; do bash .tmp/walk/replay.sh "stop's bounce longer $k a m/s" "K=$k python ../auto-rpg/.tmp/walk/stopspring.py"; done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

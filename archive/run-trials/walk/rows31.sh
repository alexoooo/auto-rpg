cd /c/Users/ostro/RustroverProjects/auto-rpg
for m in none pace; do bash .tmp/walk/replay.sh "walk after hand-back at stand height: $m" "MODE=$m python ../auto-rpg/.tmp/walk/standheight.py"; done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

cd /c/Users/ostro/RustroverProjects/auto-rpg
for c in 3 2 5; do bash .tmp/walk/replay.sh "stance plans braking at most $c" "C=$c python ../auto-rpg/.tmp/walk/brakeplan.py"; done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

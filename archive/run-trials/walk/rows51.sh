cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "PW=30" "PW=100" "TW=30" "TW=100"; do bash .tmp/walk/replay.sh "braking stance weights $v" "$v python ../auto-rpg/.tmp/walk/stopweights.py"; done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

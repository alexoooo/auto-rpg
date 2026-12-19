cd /c/Users/ostro/RustroverProjects/auto-rpg
for x in 0.02 0.04 0.07; do bash .tmp/walk/replay.sh "stop lands $x further a m/s" "X=$x python ../auto-rpg/.tmp/walk/stopahead.py"; done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

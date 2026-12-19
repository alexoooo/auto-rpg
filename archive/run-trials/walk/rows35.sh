cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "MOST=0.2" "LEAN=40" "CAP=0.15" "CAP=0.25" "MOST=0.2 LEAN=40"; do
bash .tmp/walk/replay.sh "braking trunk: $v" "$v python ../auto-rpg/.tmp/walk/trunkrow.py"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

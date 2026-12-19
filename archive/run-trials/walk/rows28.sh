cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "CAP=1 LEAD=0.05 PAST=1.5" "CAP=1 LEAD=0.05 THRUST=0.0125 PAST=1.5" "CAP=1 LEAD=0.05 PAST=1" "CAP=0.5 LEAD=0.1 THRUST=0.025 PAST=1"; do
bash .tmp/walk/replay.sh "brake capped: $v" "$v python ../auto-rpg/.tmp/walk/brakecap.py"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

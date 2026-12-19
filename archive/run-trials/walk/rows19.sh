cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "L=0.05 TOP=1 TP=-0.015" "L=0.05 TOP=1 TP=-0.005" "L=0 TOP=1 TP=-0.01" "L=0.05 TP=-0.01" "L=0.02 TOP=1 TP=-0.01"; do
bash .tmp/walk/replay.sh "stop: $v" "$v python ../auto-rpg/.tmp/walk/stopbrake.py"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

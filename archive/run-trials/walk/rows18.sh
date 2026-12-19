cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "SP=-0.01" "SP=-0.02" "TP=-0.01" "SP=-0.01 TP=-0.01"; do
bash .tmp/walk/replay.sh "stop: lead 0.05, top 1, $v" "L=0.05 TOP=1 $v python ../auto-rpg/.tmp/walk/stopbrake.py"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

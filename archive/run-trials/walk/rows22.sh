cd /c/Users/ostro/RustroverProjects/auto-rpg
for v in "L=0.02 TOP=1.5 TP=0" "L=0 TOP=1.5 TP=-0.005" "L=0.02 TOP=2 TP=-0.005" "L=0.03 TOP=1.5 TP=-0.005"; do
bash .tmp/walk/replay.sh "stop: $v" "$v python ../auto-rpg/.tmp/walk/stopbrake.py"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

cd /c/Users/ostro/RustroverProjects/auto-rpg
for k in 0.025 0; do
bash .tmp/walk/replay.sh "stop: mild pair, landing gain $k slowing" "L=0.02 TOP=1.5 TP=-0.005 python ../auto-rpg/.tmp/walk/stopbrake.py && K=$k python ../auto-rpg/.tmp/walk/stopgain.py"
done
bash .tmp/walk/replay.sh "stop: L0.05 TOP1.5 TP-0.005, landing gain 0 slowing" "L=0.05 TOP=1.5 TP=-0.005 python ../auto-rpg/.tmp/walk/stopbrake.py && K=0 python ../auto-rpg/.tmp/walk/stopgain.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"

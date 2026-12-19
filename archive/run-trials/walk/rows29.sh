cd /c/Users/ostro/RustroverProjects/auto-rpg
for e in 0.05 0.25 0.5; do
bash .tmp/walk/replay.sh "hand to the walk once it slows by $e" "E=$e python ../auto-rpg/.tmp/walk/handwalk.py"
done
powershell -NoProfile -Command "Get-Date -Format HH:mm"

cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "push lead 0.15 (RUN_SPRING.ahead)" "sed -i 's/thrust: 0.04, ahead: 0.1 }/thrust: 0.04, ahead: 0.15 }/' src/control/balance/tuning.ts"
bash .tmp/walk/replay.sh "the push line from halfway to the heel" "python ../auto-rpg/.tmp/walk/aimheel.py 0.5"
bash .tmp/walk/replay.sh "the excess pitch lever onto the heel" "python ../auto-rpg/.tmp/walk/aimheelowed.py 1"
bash .tmp/walk/replay.sh "thrust 0.02 while braking" "python ../auto-rpg/.tmp/walk/brakethrust.py 0.02"
powershell -NoProfile -Command "Get-Date -Format HH:mm"

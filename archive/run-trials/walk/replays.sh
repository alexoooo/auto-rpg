cd /c/Users/ostro/RustroverProjects/auto-rpg
bash .tmp/walk/replay.sh "control: the code as it stands" "true"
bash .tmp/walk/replay.sh "bc9c39967 undone (a flying stop asks the run's pitch)" "git show bc9c39967 -- src | git apply -R"
bash .tmp/walk/replay.sh "the retraction (2e913a209)" "git show 2e913a209 -- src | git apply"
bash .tmp/walk/replay.sh "ea61d82de undone (RUN_YAW 1)" "sed -i 's/^const RUN_YAW = 3;/const RUN_YAW = 1;/' src/control/balance/balance.ts"
bash .tmp/walk/replay.sh "the fold at 0" "python ../auto-rpg/.tmp/walk/foldlag.py 0"
bash .tmp/walk/replay.sh "the hold from half the swing" "python ../auto-rpg/.tmp/walk/holdearly.py 0.5"
bash .tmp/walk/replay.sh "the swing's peak placed by its flight" "python ../auto-rpg/.tmp/walk/swingpeak.py"
powershell -NoProfile -Command "Get-Date -Format HH:mm"

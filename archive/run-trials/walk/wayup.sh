# The man's way-up cells ($@) under main and four forms of the held stand, each probed on the trial copy.
for CELLNAME in "$@"; do
for V in "main|true" "plain|git apply ../auto-rpg/.tmp/lean/land23.patch && python ../auto-rpg/.tmp/walk/holdvar.py plain 0" "plain+inset|git apply ../auto-rpg/.tmp/lean/land23.patch && python ../auto-rpg/.tmp/walk/holdvar.py plain margin" "bounded-inset|git apply ../auto-rpg/.tmp/lean/land23.patch && python ../auto-rpg/.tmp/walk/holdvar.py bounded 0" "land23|git apply ../auto-rpg/.tmp/lean/land23.patch"; do
  NAME=${V%%|*}; PATCH=${V#*|}
  (cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- . && eval "$PATCH" && npx tsc --noEmit -p . | head -3)
  CELL=$CELLNAME bash .tmp/walk/cellprobe.sh man-run-flying-mxrnkelf "$CELLNAME $NAME" | grep -v '^{"probes"' | cut -c1-330
  (cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- .)
done; done

# Cells $1 (comma list) under named patches ("name|patch" ...), each probed on the trial copy.
IFS=, read -ra CELLS <<< "$1"; shift
for CELLNAME in "${CELLS[@]}"; do for V in "$@"; do
  NAME=${V%%|*}; PATCH=${V#*|}
  (cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- . && eval "$PATCH" && npx tsc --noEmit -p . | head -3)
  if [ "$CELLNAME" = dash ]; then C=; else C=$CELLNAME; fi
  CELL=$C bash .tmp/walk/cellprobe.sh man-run-flying-mxrnkelf "$CELLNAME $NAME" | grep -v '^{"probes"' | cut -c1-200
  (cd /c/Users/ostro/RustroverProjects/auto-rpg-run && git checkout -q -- .)
done; done

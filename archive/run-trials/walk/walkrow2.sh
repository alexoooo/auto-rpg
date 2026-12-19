# Probe the walk task's cell (CELL, default its own) on the worktree with $2; $1 labels it.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
[ -n "$2" ] && { eval "$2" || exit 1; }
npx tsc --noEmit -p . 2>&1 | head -3
cd ../auto-rpg
bash .tmp/walk/cellprobe.sh man-walk-upright-mxn8hfwu "$1" | grep -v '^{"probes"' | sed 's/; feet falls.*//' | cut -c1-400

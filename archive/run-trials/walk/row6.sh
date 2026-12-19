# $1 name, $2 stride keys, $3 "uncap" to ask the walk the whole pace; the worktree at ../auto-rpg-push.patch
W=../auto-rpg-run
(cd $W && git checkout -q -- . && git apply ${PATCH:-../auto-rpg-push.patch} \
 && sed -i 's/      if (settings.entry === "first-lift" && memory.bearing === null/      if (along > 99 \&\& settings.entry === "first-lift" \&\& memory.bearing === null/; s/      if (landed && memory.capped > 0 && memory.faced >= settings.settled/      if (along > 99 \&\& landed \&\& memory.capped > 0 \&\& memory.faced >= settings.settled/' src/skills/locomotion/run/run/handover.ts \
 && sed -i "s/export const BALANCE_STRIDE = { recoveryLever: 0.6,/export const BALANCE_STRIDE = { $2, recoveryLever: 0.6,/" src/skills/locomotion/run/index.ts)
[ "$3" = uncap ] && (cd $W && sed -i 's/    may \&\& asked \&\& asked\[0\] > settings.run ? \[settings.run, asked\[1\] \* settings.run \/ asked\[0\]\] : asked;/    asked;/' src/skills/locomotion/run/run/run.ts)
(cd $W && echo "  $(git diff --stat | tail -1)"; npx tsc --noEmit -p . 2>&1 | head -3)
line=$(bash .tmp/walk/walk-trace.sh "$1"); echo "$line"; p=$(echo "$line" | grep -o 'probe-[0-9a-f]*')
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json ".tmp/walk/trace-$p.json"
echo "vs main:"; node .tmp/walk/pair.cjs probe-b5ef5ac797ac $p falls,reach2,reach3,reach4,covered1,covered2,covered3 | tail -7
echo "vs walk only:"; node .tmp/walk/pair.cjs probe-b088cd019c28 $p falls,reach2,covered1,covered2,covered3 | tail -5
node .tmp/walk/walk-read.cjs "C:/Users/ostro/RustroverProjects/auto-rpg/.tmp/walk/trace-$p.json" | tail -18

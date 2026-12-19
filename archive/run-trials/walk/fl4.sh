# its-way's record, actor off, with the given settings; flight.mjs on four headings in parallel.
cd /c/Users/ostro/RustroverProjects/auto-rpg/.tmp/walk/head
git checkout -- assets/skills/locomotion/walk-run/its-way.json; node .tmp/walk/setrun.mjs "$@" > /dev/null; [ -n "$STRIDE" ] && node .tmp/walk/setstride.mjs $STRIDE
for h in 1.1780972450961724 2.748893571891069 4.319689898685965 5.890486225480862; do node .tmp/walk/flight.mjs .tmp/walk/itsway.json $h 2>&1 | tail -2 | head -1 & done; wait

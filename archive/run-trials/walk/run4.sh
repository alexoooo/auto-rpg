# Sets its-way's worktree record (the pitch patch's, actor off) with the given settings and traces the four twin headings in parallel.
cd /c/Users/ostro/RustroverProjects/auto-rpg/.tmp/walk/head
git checkout -- assets/skills/locomotion/walk-run/its-way.json
node .tmp/walk/setrun.mjs "$@" > /dev/null
out=""
for h in 1.1780972450961724 2.748893571891069 4.319689898685965 5.890486225480862; do
  ( r=$(node .tmp/walk/travel16.mjs .tmp/walk/itsway.json $h 2>&1 | grep -E "^end|^ahead|Error" | tr '\n' ' '); f=$(echo "$r" | grep -o "fell at [0-9a-z.]*" | sed 's/fell at //'); l=$(echo "$r" | grep -o "v mean late [0-9.]*" | sed 's/v mean late //'); v=$(echo "$r" | grep -o "v at 4.0/5.0/6.0 [0-9./]*" | sed 's/v at 4.0\/5.0\/6.0 //'); printf "%s fell %s v4/5/6 %s late %s\n" "${h:0:4}" "${f:0:5}" "$v" "$l" ) &
done; wait

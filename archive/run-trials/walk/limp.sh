# The dash's trials with the no-op mind (a limp body): its centre and head traced, to read whether its fall is the same in its own
# frame at every heading (the solver's isotropy, no control). Kept as .tmp/walk/limp-<probe>.json.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- . || exit 1
sed -i 's/        mind: lone.mind,/        mind: { kind: "noop:mind" } as never,/' src/evaluation/lone.ts
grep -c 'noop:mind' src/evaluation/lone.ts || exit 1
cd ../auto-rpg
trials=$(for t in $(cat .tmp/walk/trials.txt); do printf '"%s",' $t; done); trials=${trials%,}
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[$trials],\"paths\":[\"body.physical.centre\",\"body.physical.head\"],\"every\":1}}")
echo "$out" | cut -c1-400
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1); cp .tmp/hub/man-run-flying-mxrnkelf/$p/trace.json ".tmp/walk/limp-$p.json" && echo "kept .tmp/walk/limp-$p.json"
(cd ../auto-rpg-run && git checkout -q -- .)

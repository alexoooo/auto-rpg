# The three marks of a form ($1 label; the tree's state now): stances at 2.0-3.5 m/s on four traced trials.
paths=$(cat .tmp/walk/stance-paths.txt)
out=$(bash .tmp/walk/probe-wait.sh "{\"to\":\"its cell\",\"tree\":\"../auto-rpg-run\",\"trace\":{\"trials\":[\"7795aecf\",\"3a2c2445\",\"da88e41d\",\"90444483\"],\"paths\":[$paths],\"every\":1}}")
p=$(echo "$out" | grep -o 'probe-[0-9a-f]*' | head -1)
cp .tmp/hub/man-run-balance-mxp5uul1/$p/trace.json .tmp/walk/marks-$p.json
echo "$1 $p"; node .tmp/walk/stance-table.cjs .tmp/walk/marks-$p.json 2.0 3.5 | grep -E "stances|speed|stance s|ahead of hip|vy take-off|knee at take-off|hip act mean|flight"

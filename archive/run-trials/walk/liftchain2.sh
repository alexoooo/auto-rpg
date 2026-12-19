T=man-balance-push-mxmiut2u
until ! curl -s localhost:5190/tasks/$T | grep -q '"holder":{"by":"hub"'; do curl -s -m 120 "localhost:5190/tasks/$T?wait=100" > /dev/null; done
echo "hub free $(date +%H:%M)"
bash .tmp/walk/ahead3.sh plift pliftr; bash .tmp/walk/dither3.sh plift pliftr
bash .tmp/walk/probe3.sh $T .tmp/walk/tr-lift.json prule2

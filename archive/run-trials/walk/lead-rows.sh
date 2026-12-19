for k in 0.85 0.7; do (cd ../auto-rpg-run && git checkout -q -- . && git apply ../auto-rpg-running49.patch && python - "$k" <<'PY'
import io,sys
p='src/control/balance/swing.ts'; s=io.open(p,encoding='utf8',newline='').read()
a="""  swingWayToRef(swing, underway.time, progress);
  const eased"""
b="""  const leads = "flies" in swing && swing.flies !== undefined ? %s : 1;
  swingWayToRef(leads === 1 ? swing : { ...swing, seconds: swing.seconds * leads, aloft: (swing.aloft ?? 0) * leads }, underway.time, progress);
  const eased""" % sys.argv[1]
assert s.count(a)==1; s=s.replace(a,b); io.open(p,'w',encoding='utf8',newline='').write(s)
PY
npx tsc --noEmit -p . 2>&1 | head -3) && bash .tmp/walk/run-row.sh "running49 flying way leads its descent $k" .tmp/walk/run-probe-276e2eaf7799.json | grep -E "probe-|flying steps|seconds run|top m/s"; done

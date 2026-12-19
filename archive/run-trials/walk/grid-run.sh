# Each row of the grid written into the worktree's balance variation and probed on the cell against main.
cd /c/Users/ostro/RustroverProjects/auto-rpg
while IFS=$'\t' read -r name row; do
  (cd ../auto-rpg-run && git checkout -q -- src/skills/locomotion/run/index.ts)
  python - "$row" <<'PY'
import io,sys,json
row=json.loads(sys.argv[1]); p='../auto-rpg-run/src/skills/locomotion/run/index.ts'
s=io.open(p,encoding='utf8',newline='').read()
a='''run: { ...BALANCE_CYCLE, ...config.tuning?.run },
    walk: { run: BALANCE_RUN, ...config.tuning?.walk } } }, BALANCE_SETTLED),'''
assert s.count(a)==1
b='''run: { ...BALANCE_CYCLE, ...%s, ...config.tuning?.run }, braking: { ...%s, ...config.tuning?.braking },
    walk: { run: BALANCE_RUN, ...%s, ...config.tuning?.walk } } }, BALANCE_SETTLED),''' % (json.dumps(row.get('run',{})), json.dumps(row.get('braking',{})), json.dumps(row.get('walk',{})))
io.open(p,'w',encoding='utf8',newline='').write(s.replace(a,b))
PY
  said=$(bash .tmp/walk/probe-wait.sh '{"to":"its cell","tree":"../auto-rpg-run"}')
  echo "$name | $(echo "$said" | grep -o '[0-9]*/32 passed, [0-9]* down\|stopSeconds [0-9.]*\|reach4 [0-9.]*\| stubs [0-9.]*\|probe-[0-9a-f]*' | tr '\n' ' ')" >> .tmp/walk/grid-out.txt
done < .tmp/walk/grid-rows.txt
(cd ../auto-rpg-run && git checkout -q -- src/skills/locomotion/run/index.ts)
echo DONE >> .tmp/walk/grid-out.txt

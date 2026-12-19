# $1 seconds $2 rest over the goal's height $3 damping $4 thrust [$5 landing bound]
cd ../auto-rpg-run && git checkout -q -- . && git apply ../auto-rpg-running55.patch && python ../auto-rpg/.tmp/walk/spring.py $1 $2 $3 $4 || exit 1
sed -i 's|    (plan as unknown as { rest?: number }).rest = undefined;|    (plan as unknown as { rest?: number }).rest = RUN_SPRING.length * goal.height;|' src/control/balance/carry.ts
sed -i 's|(held.rest ??= length \* RUN_SPRING.length)|(held.rest ??= length)|' src/control/balance/carry.ts
grep -c "rest = RUN_SPRING.length \* goal.height" src/control/balance/carry.ts
[ -n "$5" ] && sed -i "s/0.4 \* r) + 0 \* stance/$5 * r) + 0 * stance/" src/control/balance/step.ts
npx tsc --noEmit -p . 2>&1 | head -3

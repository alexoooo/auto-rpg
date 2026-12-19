W=/c/Users/ostro/RustroverProjects/auto-rpg/.tmp/walk
cd $W/head && git status --short | head -3
node scripts/fingerprint.mjs --json ../fp-ab-before.json > /dev/null 2>&1
node scripts/inventory.mjs --json ../inv-ab-before.json > /dev/null 2>&1
ls -la ../fp-ab-before.json ../inv-ab-before.json
cd $W/base && git diff --stat
npx tsc --noEmit -p . && echo tsc-ok
node scripts/fingerprint.mjs --compare ../fp-ab-before.json 2>&1 | grep -vE "^(sight|weathering|cut-away)" | tail -40
npm test 2>&1 | grep -E "^ℹ (pass|fail)|✖" | head -20
node scripts/inventory.mjs --compare ../inv-ab-before.json 2>&1 | tail -3
echo finished

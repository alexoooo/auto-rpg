cd /c/Users/ostro/RustroverProjects/auto-rpg/.tmp/walk/base && git status --short | head -3
node scripts/fingerprint.mjs --json ../fp-el-before.json > /dev/null 2>&1
node scripts/inventory.mjs --json ../inv-el-before.json > /dev/null 2>&1
ls -la ../fp-el-before.json ../inv-el-before.json
cd ../head && git diff --stat
npx tsc --noEmit -p . && echo tsc-ok
node scripts/fingerprint.mjs --compare ../fp-el-before.json 2>&1 | grep -vE "^(sight|weathering|cut-away)" | tail -40
npm test 2>&1 | grep -E "^ℹ (pass|fail)|^not ok|✖" | head -20
node scripts/inventory.mjs --compare ../inv-el-before.json 2>&1 | tail -3
echo finished

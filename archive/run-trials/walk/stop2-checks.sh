cd ../base && git checkout -q -- assets src && git status --short | head -3
node scripts/fingerprint.mjs --json ../fp-stop2-before.json > /dev/null 2>&1
node scripts/inventory.mjs --json ../inv-stop2-before.json > /dev/null 2>&1
ls -la ../fp-stop2-before.json ../inv-stop2-before.json
cd ../head && git checkout -q -- assets && git diff --stat
npx tsc --noEmit -p . && echo tsc-ok
node scripts/fingerprint.mjs --compare ../fp-stop2-before.json 2>&1 | grep -vE "^(sight|weathering|cut-away)" | tail -12
npm test 2>&1 | grep -E "^ℹ (pass|fail)"
node scripts/inventory.mjs --compare ../inv-stop2-before.json 2>&1 | tail -3
node scripts/fingerprint.mjs --relay 127 2>&1 | tail -1
echo finished

# Fingerprint the worktree with patch $1 (a path, or "none") against fp-base2 and print how many cases moved and which.
cd /c/Users/ostro/RustroverProjects/auto-rpg-run || exit 1
git checkout -q -- .
[ "$1" = none ] || git apply "$1" || exit 1
out=../auto-rpg/.tmp/walk/fp-$(basename "$1" .patch).txt
node scripts/fingerprint.mjs --relay 127 --compare ../auto-rpg/.tmp/walk/fp-base2.json > "$out" 2>&1
git checkout -q -- .
echo "$(basename "$1"): $(grep -c '^MOVED' "$out") moved: $(grep '^MOVED' "$out" | sed 's/MOVED: //; s/ (.*//' | head -8 | tr '\n' ';')"

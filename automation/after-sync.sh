#!/bin/bash
# history: update the Analysis history files. commit: save data/ to the repo.
if [ "$1" = history ]; then
  node automation/history.mjs || echo "history update failed - the stock files are still saved"
  CAT=fp node automation/history.mjs || echo "feature phone history update failed"
  CAT=acc node automation/history.mjs || echo "accessories history update failed"
  CAT=fpg node automation/history.mjs || echo "factory price history update failed"
  CAT=fps node automation/history.mjs || echo "FP stock history update failed"
  CAT=ea node automation/history.mjs || echo "electronics history update failed"
  CAT=eol node automation/history.mjs || echo "EOL history update failed"
  for f in data/item-list-c[0-9]*.csv; do [ -f "$f" ] || continue; c=$(basename "$f" .csv); c=${c#item-list-}; CAT=$c node automation/history.mjs || echo "$c history update failed"; done   # new main categories added on the website
  node automation/returns-info.mjs || echo "returns categories update failed"
  node automation/arrivals.mjs || echo "arrivals update failed"
  node automation/reorder.mjs || echo "reorder file update failed"
  exit 0
fi
[ -d data ] || exit 0
git config user.name "stock-bot"
git config user.email "stock-bot@users.noreply.github.com"
git add data/
git diff --cached --quiet && exit 0
git commit -m "Auto stock sync $(date -u +%FT%TZ)"
git pull --rebase -X theirs || { git rebase --abort; git pull --no-rebase -X ours --no-edit; }   # keep this run's newer files if data/ clashes
git push || { git pull --rebase -X theirs && git push; }   # another sync pushed in the same second

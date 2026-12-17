#!/bin/bash
# history: update the Analysis history files. commit: save data/ to the repo.
if [ "$1" = history ]; then
  node automation/history.mjs || echo "history update failed - the stock files are still saved"
  CAT=fp node automation/history.mjs || echo "feature phone history update failed"
  CAT=acc node automation/history.mjs || echo "accessories history update failed"
  CAT=fpg node automation/history.mjs || echo "factory price history update failed"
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
git push

#!/bin/bash
# After an upload of the website's code: test every page. Works = this version is remembered (tag site-ok).
# Broken twice in a row = the website's code goes back to the last version that worked. data/ (stock, sales) is NEVER touched.
set -u
SHA=$(git rev-parse HEAD); CODE=(. ':!data' ':!automation' ':!.github')
t() { node "$1/automation/site-test.mjs" "$2"; }
t . . || { echo "--- trying once more"; sleep "${WAIT:-20}"; t . . ; }
if [ $? = 0 ]; then
  git tag -f site-ok "$SHA" >/dev/null && git push -q -f origin refs/tags/site-ok && echo "All pages work - remembered as the last good version"
  exit 0
fi
git fetch -q origin main
if ! git diff --quiet "$SHA" origin/main -- "${CODE[@]}"; then echo "A newer upload is already there - it is checked by its own run"; exit 1; fi
git fetch -q -f origin refs/tags/site-ok:refs/tags/site-ok || { echo "No good version remembered yet - nothing changed"; exit 1; }
git diff --quiet site-ok "$SHA" -- "${CODE[@]}" && { echo "The code is the same as the last good version, so the data or this server is the cause - nothing changed"; exit 1; }
# is it really the new code? the last good version is tested with today's data
OLD=$(mktemp -d); git archive site-ok | tar x -C "$OLD"; rm -rf "$OLD/data"; cp -r data "$OLD/data"
if ! t "$OLD" "$OLD"; then echo "The last good version fails with this data too, so the new code is not the cause - nothing changed"; exit 1; fi
git config user.name "site-check"; git config user.email "site-check@users.noreply.github.com"
for i in 1 2 3 4 5; do
  git fetch -q origin main; git checkout -q -B site-back origin/main
  git diff --quiet "$SHA" HEAD -- "${CODE[@]}" || { echo "A newer upload is already there - nothing changed"; exit 1; }
  git checkout site-ok -- "${CODE[@]}"
  git commit -q -m "Website put back to the last working version (the new one failed the page test)"
  git push -q origin site-back:main && { echo "Website put back to the last working version"; exit 1; }
  sleep 5
done
echo "Could not put the website back"; exit 1

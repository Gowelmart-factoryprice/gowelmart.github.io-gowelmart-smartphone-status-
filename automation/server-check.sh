#!/bin/bash
# Retry helper: if this fresh GitHub server is in the same address group (first 3 numbers) as the
# server that just failed, do not sync from it - ask GitHub for another server instead (at most 3 times,
# and only before 8:25 PM IST while GoAct is open). Writes skip=true to $GITHUB_OUTPUT when it hands over.
# env: ONLY (products = GoAct is down, website stock only), BAD (failed address), HOP (how many servers were already turned away), GH_TOKEN, REPO
ME=$(curl -fsS --max-time 8 https://api.ipify.org || echo "")
echo "this server: ${ME:-unknown} | failed server: ${BAD:-unknown} | servers turned away so far: ${HOP:-0}"
grp() { echo "$1" | cut -d. -f1-3; }
MIN=$(( ( $(date -u +%-H) * 60 + $(date -u +%-M) + 330 ) % 1440 ))
if [ -n "$ME" ] && [ -n "$BAD" ] && [ "$(grp "$ME")" = "$(grp "$BAD")" ] && [ "${HOP:-0}" -lt 3 ] && [ "$MIN" -lt $((20*60+25)) ]; then
  NEXT=$(( ${HOP:-0} + 1 ))
  echo "same group as the failed server - asking GitHub for another one (try $NEXT of 3), no sync from here"
  curl -fsS -X POST -H "Authorization: Bearer $GH_TOKEN" -H "Accept: application/vnd.github+json" \
    "https://api.github.com/repos/$REPO/actions/workflows/sync-stock.yml/dispatches" \
    -d "{\"ref\":\"main\",\"inputs\":{\"hop\":\"$NEXT\",\"badip\":\"$BAD\"$([ "$ONLY" = products ] && echo ',"only":"products"')}}" && echo "skip=true" >> "$GITHUB_OUTPUT" && exit 0
  echo "could not ask for another server - syncing from this one anyway"
fi
echo "skip=false" >> "$GITHUB_OUTPUT"

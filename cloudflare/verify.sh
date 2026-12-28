#!/usr/bin/env bash
# Both hosts may briefly serve the previous release while their caches update.
set -eu
url=${1:?Expected the public game URL}
copy=$(mktemp)
trap 'rm -f "$copy"' EXIT
for attempt in {1..30}; do
  if curl -fsS --compressed --max-time 10 "$url" -o "$copy" && cmp -s docs/index.html "$copy"; then
    echo "$url matches docs/index.html"
    exit 0
  fi
  sleep 10
done
echo "::error::$url did not serve the released docs/index.html"
exit 1

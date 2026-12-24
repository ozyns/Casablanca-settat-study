#!/usr/bin/env bash
# Build, then publish dist/ to the Cloudflare Pages project casablanca-settat-study.
# Requires wrangler to be authenticated first: `npx wrangler login`.
set -euo pipefail
cd "$(dirname "$0")"
./build.sh
export WRANGLER_SEND_METRICS=false
WR="$(command -v wrangler || true)"
[ -n "$WR" ] || WR="node_modules/.bin/wrangler"
[ -x "$WR" ] || WR="npx --yes wrangler"
if ! $WR whoami 2>&1 | grep -qi 'associated with the email'; then
  echo "wrangler is not logged in - run: npx wrangler login"
  exit 2
fi
$WR pages deploy dist --project-name casablanca-settat-study --branch main --commit-dirty=true

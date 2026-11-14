#!/usr/bin/env bash
# deploy-dist.sh — build dist/ from ship.list, then deploy ONLY dist/ to Cloudflare Pages.
#
# Deploys are Jacob's yes. Run it by hand, from anywhere; it works out its own folder.
# No drive paths. No --commit-dirty: wrangler records the repo's real state.
# Replaces deploy-pages.sh, which uploaded the whole repo folder.
# Tollgate, 2026-11-13.

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Building dist/ from ship.list"
node "$HERE/build-dist.mjs"

echo "==> Deploying dist/ to Cloudflare Pages (project ascend-portal, branch main)"
wrangler pages deploy "$HERE/dist" \
  --project-name ascend-portal \
  --branch main

echo "==> Deployed. Now run the post-deploy checks in the deploy report."

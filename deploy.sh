#!/bin/sh
# Deploy poisedjakarta.com: copy the site (prototypes/home-v1) into dist/ without dev-only files, add the cache rules,
# then publish with Wrangler (settings in wrangler.jsonc). Run from anywhere:  sh deploy.sh
set -e
cd "$(dirname "$0")"
rsync -a --delete \
  --exclude node_modules --exclude .impeccable --exclude scripts --exclude 'package*.json' --exclude .DS_Store \
  prototypes/home-v1/ dist/
cp cloudflare/_headers dist/_headers
npx -y wrangler@latest deploy

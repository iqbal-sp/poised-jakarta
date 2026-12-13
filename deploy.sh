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

# Until the admin dashboard takes over, schedule-data.js is the released schedule: copy it into the admin database
# (D1, from today on) so the dashboard always matches the site. Does nothing once settings.site_schedule_sync is false.
if [ -d admin ]; then
  (cd admin && node seed/sync-site-schedule.mjs --remote) || echo "⚠️  admin D1 sync failed — run: cd admin && npm run sync:site"
fi

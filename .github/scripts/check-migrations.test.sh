#!/usr/bin/env bash
# Eine auf dem Branch nachbearbeitete neue Migration ist gegen main nur "neu".
# Gegen den vorherigen Push desselben Branches sähe sie geändert aus.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

git init --bare "$tmp/bare" >/dev/null
git init -b main "$tmp/work" >/dev/null
cd "$tmp/work"
git config user.email "ci@example.com"
git config user.name "ci"
mkdir -p supabase/migrations
echo v1 > supabase/migrations/20260101000000_on_main.sql
git add supabase/migrations/20260101000000_on_main.sql
git commit -m "main" >/dev/null
git remote add origin "$tmp/bare"
git push -u origin main >/dev/null

git checkout -b feature >/dev/null
echo new > supabase/migrations/20260202000000_branch.sql
git add supabase/migrations/20260202000000_branch.sql
git commit -m "add" >/dev/null
before="$(git rev-parse HEAD)"
echo edited > supabase/migrations/20260202000000_branch.sql
git add supabase/migrations/20260202000000_branch.sql
git commit -m "edit" >/dev/null

ON_MAIN=false BASE_SHA="$before" HEAD_SHA=HEAD \
  bash "$root/.github/scripts/check-migrations.sh" >/dev/null

if ON_MAIN=true BASE_SHA="$before" HEAD_SHA=HEAD \
  bash "$root/.github/scripts/check-migrations.sh" >/dev/null 2>&1; then
  echo "Auf main muss die Nachbearbeitung gegen before rot sein." >&2
  exit 1
fi

git checkout main >/dev/null
git checkout -b edit-merged >/dev/null
echo v2 > supabase/migrations/20260101000000_on_main.sql
git add supabase/migrations/20260101000000_on_main.sql
git commit -m "edit merged" >/dev/null
if ON_MAIN=false BASE_SHA="$before" HEAD_SHA=HEAD \
  bash "$root/.github/scripts/check-migrations.sh" >/dev/null 2>&1; then
  echo "Eine schon auf main liegende Migration darf auch abseits von main nicht geändert werden." >&2
  exit 1
fi

echo "Migrations-Basis: merge-base mit main, before nur auf main"

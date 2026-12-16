#!/usr/bin/env bash
# Entscheidet, ob Edge Functions deployed werden.
# Migrationen werden nie angewendet.
set -euo pipefail

SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"
TOKEN="${TOKEN:-}"
REF="${REF:-}"
EVENT="${EVENT_NAME:-${GITHUB_EVENT_NAME:-}}"
BEFORE="${BEFORE:-}"
HEAD="${HEAD_SHA:-${GITHUB_SHA:-HEAD}}"
OUT="${GITHUB_OUTPUT:-/dev/null}"

write_skip() {
  {
    echo "### Edge Functions"
    echo "$1"
    echo ""
    echo "\`supabase db push\` wird von diesem Workflow nicht ausgeführt."
  } >> "$SUMMARY"
  echo "deploy=false" >> "$OUT"
}

if [ -z "$TOKEN" ] || [ -z "$REF" ]; then
  write_skip "Deploy übersprungen: \`SUPABASE_ACCESS_TOKEN\` oder \`SUPABASE_PROJECT_REF\` ist nicht gesetzt. Es wird kein Supabase-Projekt kontaktiert."
  exit 0
fi

if [ "$EVENT" != "workflow_dispatch" ]; then
  base="$BEFORE"
  if [ -z "$base" ] || [ "$base" = "0000000000000000000000000000000000000000" ]; then
    base="$(git rev-parse "${HEAD}~1" 2>/dev/null || true)"
  fi
  if [ -n "$base" ] && git cat-file -e "${base}^{commit}" >/dev/null 2>&1; then
    changed="$(git diff --name-only "$base" "$HEAD" -- supabase/migrations || true)"
    if [ -n "$changed" ]; then
      write_skip "Deploy übersprungen: dieser Push ändert auch \`supabase/migrations\`. Functions werden nicht ausgerollt, solange das Schema nicht manuell angewendet wurde. Danach kann der Workflow manuell (\`workflow_dispatch\`) gestartet werden."
      exit 0
    fi
  fi
fi

{
  echo "### Edge Functions"
  echo "Deploy aller Functions unter \`supabase/functions\` auf das Projekt aus \`SUPABASE_PROJECT_REF\`."
  echo ""
  echo "\`supabase db push\` wird nicht ausgeführt. Funktions-Secrets bleiben im Supabase-Dashboard."
} >> "$SUMMARY"
echo "deploy=true" >> "$OUT"

#!/usr/bin/env bash
# Entscheidet, ob Edge Functions deployed werden.
# Sieht keine Tokens. Migrationen werden nie angewendet.
set -euo pipefail

SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"
EVENT="${EVENT_NAME:-${GITHUB_EVENT_NAME:-}}"
BEFORE="${BEFORE:-}"
HEAD="${HEAD_SHA:-${GITHUB_SHA:-HEAD}}"
HAS_SECRETS="${HAS_SECRETS:-false}"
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

if [ "$HAS_SECRETS" != "true" ]; then
  write_skip "Deploy übersprungen: \`SUPABASE_ACCESS_TOKEN\` oder \`SUPABASE_PROJECT_REF\` ist nicht gesetzt. Es wird kein Supabase-Projekt kontaktiert."
  exit 0
fi

if [ "$EVENT" = "workflow_dispatch" ]; then
  {
    echo "### Edge Functions"
    echo "Manueller Deploy. \`supabase db push\` wird nicht ausgeführt."
  } >> "$SUMMARY"
  echo "deploy=true" >> "$OUT"
  exit 0
fi

base="$BEFORE"
if [ -z "$base" ] || [ "$base" = "0000000000000000000000000000000000000000" ]; then
  base="$(git rev-parse "${HEAD}~1" 2>/dev/null || true)"
fi
if [ -z "$base" ] || ! git cat-file -e "${base}^{commit}" >/dev/null 2>&1; then
  write_skip "Deploy übersprungen: Basis-Commit für den Vergleich fehlt."
  exit 0
fi

functions_changed="$(git diff --name-only "$base" "$HEAD" -- supabase/functions || true)"
migrations_changed="$(git diff --name-only "$base" "$HEAD" -- supabase/migrations || true)"

if [ -z "$functions_changed" ]; then
  write_skip "Deploy übersprungen: \`supabase/functions\` ist in diesem Commit unverändert."
  exit 0
fi
if [ -n "$migrations_changed" ]; then
  write_skip "Deploy übersprungen: dieser Commit ändert auch \`supabase/migrations\`. Functions werden nicht ausgerollt, solange das Schema nicht manuell angewendet wurde."
  exit 0
fi

{
  echo "### Edge Functions"
  echo "Deploy aller Functions unter \`supabase/functions\`."
  echo ""
  echo "\`supabase db push\` wird nicht ausgeführt."
} >> "$SUMMARY"
echo "deploy=true" >> "$OUT"

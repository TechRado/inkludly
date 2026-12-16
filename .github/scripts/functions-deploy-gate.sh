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

# Nur lesend: CLI-Liste, sonst die Management-API. Kein SQL, kein db push.
migrations_are_live() {
  [ -n "${SUPABASE_ACCESS_TOKEN:-}" ] && [ -n "${SUPABASE_PROJECT_REF:-}" ] || return 1
  local versions remote_json
  versions="$(printf '%s\n' "$migrations_changed" | sed -n 's#supabase/migrations/\([0-9]\{14\}\)_.*#\1#p' | sort -u)"
  [ -n "$versions" ] || return 1
  remote_json=""
  if remote_json="$(timeout 45 supabase migration list --remote "$SUPABASE_PROJECT_REF" -o json 2>/dev/null)"; then
    :
  else
    remote_json="$(curl -fsS --max-time 30 \
      -H "Authorization: Bearer ${SUPABASE_ACCESS_TOKEN}" \
      -H "Accept: application/json" \
      "https://api.supabase.com/v1/projects/${SUPABASE_PROJECT_REF}/database/migrations" 2>/dev/null || true)"
  fi
  [ -n "$remote_json" ] || return 1
  VERSIONS="$versions" REMOTE_JSON="$remote_json" python3 - <<'PY'
import json, os, sys
raw = os.environ.get("REMOTE_JSON", "")
need = {line.strip() for line in os.environ.get("VERSIONS", "").splitlines() if line.strip()}
applied = set()
try:
    data = json.loads(raw)
except json.JSONDecodeError:
    sys.exit(1)
if isinstance(data, dict):
    data = data.get("migrations") or data.get("data") or []
if not isinstance(data, list):
    sys.exit(1)
for item in data:
    if isinstance(item, str):
        applied.add(item)
        continue
    if not isinstance(item, dict):
        continue
    for key in ("version", "remote", "Remote"):
        value = str(item.get(key) or "")
        if value and value not in ("null", "None"):
            applied.add(value.split("_", 1)[0])
missing = need - applied
sys.exit(0 if not missing else 1)
PY
}

ensure_label() {
  gh label create deploy-blocked --repo "$REPO" --color B60205 \
    --description "Functions-Deploy wartet, bis die Migrationen live sind." >/dev/null 2>&1 || true
}

open_block_issue() {
  gh issue list --repo "$REPO" --state open --search "Functions manuell deployen nach Migration in:title" \
    --json number --jq '.[0].number' 2>/dev/null || true
}

issue_body() {
  local commit_url="$1" migration_list="$2" function_list="$3"
  printf '%s\n' \
    "Migration(en) seit letztem Functions-Deploy." \
    "" \
    "Commit: ${commit_url}" \
    "" \
    "Migrationen:" \
    "${migration_list:-"- keine"}" \
    "" \
    "Wartende Functions:" \
    "${function_list:-"- keine"}" \
    "" \
    "SHA: ${HEAD}" \
    "" \
    "Ohne Nachweis, dass diese Migrationen remote angewendet sind, bleibt der Deploy gesperrt. Es wird kein SQL ausgeführt."
}

upsert_block_issue() {
  [ -n "${GH_TOKEN:-}" ] && [ -n "${REPO:-}" ] || return 0
  ensure_label
  local commit_url="$1" migration_list="$2" function_list="$3" existing body
  body="$(issue_body "$commit_url" "$migration_list" "$function_list")"
  existing="$(open_block_issue)"
  if [ -n "$existing" ]; then
    gh issue comment "$existing" --repo "$REPO" --body "$body" >/dev/null
    gh issue edit "$existing" --repo "$REPO" --add-label deploy-blocked >/dev/null 2>&1 || true
    if ! gh issue edit "$existing" --repo "$REPO" --add-assignee "${OWNER}" >/dev/null 2>&1; then
      gh issue comment "$existing" --repo "$REPO" --body "@${OWNER} Migration(en) seit letztem Functions-Deploy." >/dev/null || true
    fi
    return 0
  fi
  if ! gh issue create --repo "$REPO" --title "Functions manuell deployen nach Migration" \
    --label deploy-blocked --assignee "${OWNER}" --body "$body" >/dev/null; then
    gh issue create --repo "$REPO" --title "Functions manuell deployen nach Migration" \
      --label deploy-blocked --body "$(printf '@%s\n\n%s' "$OWNER" "$body")" >/dev/null || true
  fi
}

close_block_issue() {
  [ -n "${GH_TOKEN:-}" ] && [ -n "${REPO:-}" ] || return 0
  local existing note="$1"
  existing="$(open_block_issue)"
  [ -n "$existing" ] || return 0
  gh issue close "$existing" --repo "$REPO" --comment "$note" >/dev/null || true
}

if [ "$EVENT" = "workflow_dispatch" ]; then
  if [ "$HAS_SECRETS" != "true" ]; then
    write_skip "Deploy übersprungen: \`SUPABASE_ACCESS_TOKEN\` oder \`SUPABASE_PROJECT_REF\` ist nicht gesetzt. Es wird kein Supabase-Projekt kontaktiert."
    exit 0
  fi
  {
    echo "### Edge Functions"
    echo "Manueller Deploy. \`supabase db push\` wird nicht ausgeführt."
  } >> "$SUMMARY"
  echo "deploy=true" >> "$OUT"
  exit 0
fi

# Basis ist der letzte Commit, dessen Job functions-deploy success war.
# Dadurch enthält auch ein neuer Lauf alles seit dem letzten echten Deploy,
# falls GitHub einen auf Freigabe wartenden Lauf verwirft.
base=""
if [ -n "${REPO:-}" ]; then
  runs="$(gh api "repos/${REPO}/actions/workflows/functions-deploy.yml/runs?branch=main&per_page=20" --jq '.workflow_runs[] | "\(.id) \(.head_sha)"' || true)"
  while read -r run_id run_sha; do
    [ -z "${run_id:-}" ] && continue
    [ "$run_sha" = "$HEAD" ] && continue
    conclusion="$(gh api "repos/${REPO}/actions/runs/${run_id}/jobs" --jq '.jobs[] | select(.name=="functions-deploy") | .conclusion' || true)"
    if [ "$conclusion" = "success" ]; then
      base="$run_sha"
      break
    fi
  done <<< "$runs"
fi
if [ -z "$base" ]; then
  base="${BEFORE:-}"
  if [ -z "$base" ] && [ -f push-before/before.txt ]; then
    base="$(tr -d '[:space:]' < push-before/before.txt)"
  fi
fi
if [ -z "$base" ] || ! git cat-file -e "${base}^{commit}" >/dev/null 2>&1; then
  git fetch --no-tags origin "$base" >/dev/null 2>&1 || true
fi
if [ -z "$base" ] || ! git cat-file -e "${base}^{commit}" >/dev/null 2>&1; then
  write_skip "Deploy übersprungen: keine Push-Basis und kein früherer erfolgreicher Deploy. Es wird nicht \`HEAD~1\` verwendet."
  exit 0
fi

functions_changed="$(git diff --name-only "$base" "$HEAD" -- supabase/functions || true)"
migrations_changed="$(git diff --name-only "$base" "$HEAD" -- supabase/migrations || true)"

if [ -z "$functions_changed" ]; then
  write_skip "Deploy übersprungen: \`supabase/functions\` ist seit \`$base\` unverändert."
  exit 0
fi
if [ -n "$migrations_changed" ]; then
  commit_url="${GITHUB_SERVER_URL:-https://github.com}/${REPO}/commit/${HEAD}"
  migration_list="$(printf '%s\n' "$migrations_changed" | sed '/^$/d' | sort -u | sed 's/^/- /')"
  function_list="$(printf '%s\n' "$functions_changed" | sed '/^$/d' | awk -F/ 'NF>=3 {print $3}' | sort -u | sed 's/^/- /')"
  if migrations_are_live; then
    {
      echo "### Edge Functions"
      echo "Migration(en) seit letztem Functions-Deploy sind remote angewendet. Deploy ist erlaubt."
      echo ""
      echo "Migrationen:"
      echo "$migration_list"
      echo ""
      echo "Wartende Functions:"
      echo "$function_list"
      echo ""
      echo "Es wird kein SQL ausgeführt."
    } >> "$SUMMARY"
    close_block_issue "Die genannten Migrationen sind remote angewendet. Functions-Deploy ist wieder erlaubt."
    echo "deploy=true" >> "$OUT"
    exit 0
  fi
  {
    echo "### Edge Functions"
    echo "Migration(en) seit letztem Functions-Deploy. Es wird nicht deployed."
    echo ""
    echo "Migrationen:"
    echo "$migration_list"
    echo ""
    echo "Wartende Functions:"
    echo "$function_list"
    echo ""
    echo "Commit: $commit_url"
    echo ""
    echo "Ohne \`SUPABASE_ACCESS_TOKEN\` oder ohne Nachweis in \`supabase migration list\` bleibt die Sperre."
  } >> "$SUMMARY"
  upsert_block_issue "$commit_url" "$migration_list" "$function_list"
  echo "deploy=false" >> "$OUT"
  exit 0
fi

if [ "$HAS_SECRETS" != "true" ]; then
  write_skip "Deploy übersprungen: \`SUPABASE_ACCESS_TOKEN\` oder \`SUPABASE_PROJECT_REF\` ist nicht gesetzt. Es wird kein Supabase-Projekt kontaktiert."
  exit 0
fi

{
  echo "### Edge Functions"
  echo "Deploy aller Functions unter \`supabase/functions\`."
  echo ""
  echo "\`supabase db push\` wird nicht ausgeführt."
} >> "$SUMMARY"
echo "deploy=true" >> "$OUT"

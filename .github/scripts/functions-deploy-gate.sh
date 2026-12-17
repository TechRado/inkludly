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
    echo "Deployt: **nein**. Commit: \`${HEAD}\`"
    echo ""
    echo "$1"
    echo ""
    echo "\`supabase db push\` wird von diesem Workflow nicht ausgeführt."
  } >> "$SUMMARY"
  echo "deploy=false" >> "$OUT"
}

# Dieses Skript läuft nur, wenn vars.FUNCTIONS_AUTODEPLOY == 'true' ist
# (job-level if im Workflow). Fehlen dann die Secrets, ist das ein Fehler
# in der Einrichtung und soll sichtbar rot werden statt still zu überspringen.
if [ "$HAS_SECRETS" != "true" ]; then
  msg="FUNCTIONS_AUTODEPLOY ist 'true', aber SUPABASE_ACCESS_TOKEN oder SUPABASE_PROJECT_REF fehlt. Secrets setzen oder die Variable entfernen."
  {
    echo "### Edge Functions"
    echo "Deployt: **nein**. Commit: \`${HEAD}\`"
    echo ""
    echo "Fehler: $msg Es wird kein Supabase-Projekt kontaktiert."
  } >> "$SUMMARY"
  echo "deploy=false" >> "$OUT"
  echo "::error title=Edge-Functions-Deploy::$msg"
  exit 1
fi

if [ "$EVENT" = "workflow_dispatch" ]; then
  {
    echo "### Edge Functions"
    echo "Manueller Deploy für Commit \`${HEAD}\` freigegeben. Ob er durchlief, steht unter dem Job \`functions-deploy\`."
    echo ""
    echo "\`supabase db push\` wird nicht ausgeführt."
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
  {
    echo "### Edge Functions"
    echo "Deployt: **nein**. Commit: \`${HEAD}\`"
    echo ""
    echo "Functions und Migrationen stecken im selben Push. Es wird nicht deployed."
    echo ""
    echo "Issue: Functions manuell deployen nach Migration"
    echo ""
    echo "Commit: $commit_url"
  } >> "$SUMMARY"
  if [ -n "${GH_TOKEN:-}" ] && [ -n "${REPO:-}" ]; then
    existing="$(gh issue list --repo "$REPO" --state all --search "Functions manuell deployen nach Migration $HEAD in:title,body" --json number --jq '.[0].number' || true)"
    if [ -z "$existing" ]; then
      gh issue create --repo "$REPO" --title "Functions manuell deployen nach Migration" --body "$(printf '%s\n' "Functions und Migrationen sind im selben Push. Zuerst die Migrationen manuell anwenden, danach die Functions deployen." "" "Commit: ${commit_url}" "" "SHA: ${HEAD}")"
    fi
  fi
  echo "deploy=false" >> "$OUT"
  exit 0
fi

{
  echo "### Edge Functions"
  echo "Deploy aller Functions unter \`supabase/functions\` für Commit \`${HEAD}\` freigegeben. Ob er durchlief, steht unter dem Job \`functions-deploy\`."
  echo ""
  echo "\`supabase db push\` wird nicht ausgeführt."
} >> "$SUMMARY"
echo "deploy=true" >> "$OUT"

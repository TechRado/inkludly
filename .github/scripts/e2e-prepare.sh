#!/usr/bin/env bash
# Wählt die E2E-Datenbank: Staging, wenn alle STAGING_*-Werte gesetzt sind
# und nicht auf das Live-Projekt zeigen. Sonst lokaler Stack via supabase start.
# Schreibt die Vite-Variablen nach GITHUB_ENV. Gibt keine Schlüssel aus.
set -euo pipefail

SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"
ENV_FILE="${GITHUB_ENV:-/tmp/e2e.env}"

write_env() {
  local key="$1"
  local value="$2"
  printf '%s=%s\n' "$key" "$value" >> "$ENV_FILE"
}

if [ -n "${STAGING_SUPABASE_URL:-}" ] && [ -n "${STAGING_SUPABASE_ANON_KEY:-}" ] && [ -n "${STAGING_BETA_CODE_PARENT:-}" ] && [ -n "${STAGING_BETA_CODE_SITTER:-}" ]; then
  bash .github/scripts/refuse-live-supabase.sh compare
  write_env VITE_SUPABASE_URL "$STAGING_SUPABASE_URL"
  write_env VITE_SUPABASE_PUBLISHABLE_KEY "$STAGING_SUPABASE_ANON_KEY"
  write_env STAGING_SUPABASE_URL "$STAGING_SUPABASE_URL"
  write_env STAGING_SUPABASE_ANON_KEY "$STAGING_SUPABASE_ANON_KEY"
  write_env STAGING_BETA_CODE_PARENT "$STAGING_BETA_CODE_PARENT"
  write_env STAGING_BETA_CODE_SITTER "$STAGING_BETA_CODE_SITTER"
  write_env E2E_MODE staging
  {
    echo "### E2E-Ziel"
    echo "Staging-Projekt. Die Live-URL aus der committeten \`.env\` wurde abgelehnt, falls sie gleich wäre."
  } >> "$SUMMARY"
  exit 0
fi

{
  echo "### E2E-Ziel"
  echo "Kein vollständiges Staging-Secret-Set. Lokaler Stack via \`supabase start\` (ohne Edge-Runtime)."
  echo "Beta-Codes aus \`supabase/seed.sql\`: \`E2E-PARENT\`, \`E2E-SITTER\`."
  echo "Die Auth-Mail-Hook und die anderen Edge Functions starten in diesem Job nicht. E-Mail-Bestätigung ist im lokalen \`config.toml\` aus."
} >> "$SUMMARY"

if ! supabase start -x edge-runtime; then
  echo "Erster lokaler Start fehlgeschlagen. Ein zweiter Versuch."
  supabase stop --no-backup || true
  supabase start -x edge-runtime
fi
supabase status -o env > /tmp/supabase-status.env
set -a
# shellcheck disable=SC1091
source /tmp/supabase-status.env
set +a
rm -f /tmp/supabase-status.env

if [ -z "${API_URL:-}" ] || [ -z "${ANON_KEY:-}" ]; then
  echo "supabase status hat API_URL oder ANON_KEY nicht geliefert." >&2
  exit 1
fi

write_env VITE_SUPABASE_URL "$API_URL"
write_env VITE_SUPABASE_PUBLISHABLE_KEY "$ANON_KEY"
write_env STAGING_SUPABASE_URL "$API_URL"
write_env STAGING_SUPABASE_ANON_KEY "$ANON_KEY"
write_env STAGING_BETA_CODE_PARENT "E2E-PARENT"
write_env STAGING_BETA_CODE_SITTER "E2E-SITTER"
write_env E2E_MODE local
echo "Lokaler Stack bereit unter $API_URL"

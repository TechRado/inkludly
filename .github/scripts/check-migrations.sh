#!/usr/bin/env bash
# Bestehende Dateien unter supabase/migrations dürfen nicht geändert,
# gelöscht oder umbenannt werden. Neue Dateien sind erlaubt.
# Außerhalb von main zählt der Merge-Base mit origin/main, nicht der vorherige Push.
# Auf main selbst bleibt github.event.before die Basis.
set -euo pipefail

SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"

if [ -n "${MIGRATION_NAME_STATUS+x}" ]; then
  diff_out="$MIGRATION_NAME_STATUS"
else
  BASE_SHA="${BASE_SHA:-}"
  HEAD_SHA="${HEAD_SHA:-HEAD}"
  if [ "${ON_MAIN:-}" != "true" ]; then
    git fetch --no-tags origin main
    BASE_SHA="$(git merge-base HEAD origin/main)"
  elif [ -z "$BASE_SHA" ] || [ "$BASE_SHA" = "0000000000000000000000000000000000000000" ]; then
    git fetch --no-tags origin main
    BASE_SHA="$(git merge-base HEAD origin/main)"
  fi
  if ! git cat-file -e "${BASE_SHA}^{commit}" >/dev/null 2>&1; then
    git fetch --no-tags origin "$BASE_SHA" || git fetch --no-tags origin main
  fi
  if ! git cat-file -e "${BASE_SHA}^{commit}" >/dev/null 2>&1; then
    echo "Basis-Commit für den Migrations-Check ist nicht verfügbar." >&2
    exit 1
  fi
  if ! git cat-file -e "${HEAD_SHA}^{commit}" >/dev/null 2>&1; then
    echo "HEAD-Commit für den Migrations-Check ist nicht verfügbar." >&2
    exit 1
  fi
  diff_out="$(git diff --name-status --find-renames "${BASE_SHA}...${HEAD_SHA}" -- supabase/migrations)"
fi

added=()
bad=()

while IFS=$'\t' read -r status path1 path2; do
  [ -z "${status:-}" ] && continue
  code="${status:0:1}"
  if [ "$code" = "A" ]; then
    added+=("$path1")
  elif [ -n "${path2:-}" ]; then
    bad+=("${status} ${path1} -> ${path2}")
  else
    bad+=("${status} ${path1}")
  fi
done <<< "$diff_out"

{
  echo "### Migrationen"
  echo "Erlaubt sind nur neue Dateien. Bestehende Migrationen werden nicht geändert und nie automatisch auf eine Datenbank angewendet."
  if [ "${#added[@]}" -eq 0 ] && [ "${#bad[@]}" -eq 0 ]; then
    echo "Keine Änderungen unter \`supabase/migrations\`."
  fi
  if [ "${#added[@]}" -gt 0 ]; then
    echo ""
    echo "Neue Dateien:"
    for file in "${added[@]}"; do
      echo "- \`$file\`"
    done
  fi
  if [ "${#bad[@]}" -gt 0 ]; then
    echo ""
    echo "Nicht erlaubt:"
    for file in "${bad[@]}"; do
      echo "- \`$file\`"
    done
  fi
} >> "$SUMMARY"

if [ "${#bad[@]}" -gt 0 ]; then
  echo "Migrations-Check fehlgeschlagen. Bestehende Dateien unter supabase/migrations dürfen nicht geändert, gelöscht oder umbenannt werden." >&2
  printf '  %s\n' "${bad[@]}" >&2
  exit 1
fi

echo "Migrations-Check ok (${#added[@]} neue Datei(en))."

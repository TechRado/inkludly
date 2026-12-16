#!/usr/bin/env bash
# Verhindert, dass Preview oder Smoke gegen das Live-Projekt aus der
# committeten .env laufen. Gibt keine URL aus.
set -euo pipefail

mode="${1:-compare}"

normalize() {
  printf '%s' "$1" | tr -d '"' | tr -d "'" | tr -d '[:space:]' | sed 's:/*$::'
}

host_of() {
  normalize "$1" | sed -E 's#^[a-zA-Z][a-zA-Z0-9+.-]*://##' | sed 's#/.*##'
}

read_live_url() {
  local file="$1"
  if [ ! -f "$file" ]; then
    echo "Live-Vergleich nicht möglich: $file fehlt." >&2
    exit 1
  fi
  local raw
  raw="$(grep -E '^VITE_SUPABASE_URL=' "$file" | head -n1 | cut -d= -f2- || true)"
  if [ -z "$raw" ]; then
    echo "Live-Vergleich nicht möglich: VITE_SUPABASE_URL fehlt in $file." >&2
    exit 1
  fi
  normalize "$raw"
}

case "$mode" in
  compare)
    if [ -z "${STAGING_SUPABASE_URL:-}" ]; then
      echo "STAGING_SUPABASE_URL ist leer." >&2
      exit 1
    fi
    live="$(read_live_url "${LIVE_ENV_FILE:-.env}")"
    staging="$(normalize "$STAGING_SUPABASE_URL")"
    if [ "$staging" = "$live" ]; then
      echo "STAGING_SUPABASE_URL zeigt auf dasselbe Projekt wie die committete .env. Abbruch, Live-Daten werden nicht angefasst." >&2
      exit 1
    fi
    echo "Staging-Projekt unterscheidet sich vom Live-Projekt."
    ;;
  scan-dist)
    env_file="${2:-.env.ci-live}"
    live_host="$(host_of "$(read_live_url "$env_file")")"
    if [ -z "$live_host" ]; then
      echo "Live-Host konnte nicht gelesen werden." >&2
      exit 1
    fi
    if [ ! -d dist ]; then
      echo "dist fehlt, Scan nicht möglich." >&2
      exit 1
    fi
    if grep -R -a -F -q -- "$live_host" dist; then
      echo "Der Build enthält den Host des Live-Projekts. Abbruch, dieses Artefakt wird nicht verwendet." >&2
      exit 1
    fi
    echo "Build enthält den Live-Host nicht."
    ;;
  *)
    echo "Unbekannter Modus: $mode" >&2
    exit 1
    ;;
esac

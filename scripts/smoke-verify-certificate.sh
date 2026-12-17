#!/usr/bin/env bash
# verify-certificate mit fremder document_id. Erwartung: HTTP 403.
# Bei HTTP 200 kann die Function einen Vorschlag schreiben. Das ist kein reiner Leseaufruf.
# Schickt nur document_id. Zugangsdaten kommen aus der Umgebung, nicht aus dem Repo.
set -euo pipefail

need() {
  if [ -z "${!1:-}" ]; then
    echo "Fehlt: $1" >&2
    exit 2
  fi
}

need SMOKE_SUPABASE_URL
need SMOKE_ANON_KEY
need SMOKE_FOREIGN_DOCUMENT_ID

if ! printf '%s' "$SMOKE_FOREIGN_DOCUMENT_ID" | grep -Eq \
  '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
then
  echo "SMOKE_FOREIGN_DOCUMENT_ID ist keine UUID." >&2
  exit 2
fi

url="${SMOKE_SUPABASE_URL%/}"
token="${SMOKE_ACCESS_TOKEN:-}"

cleanup() {
  local path
  for path in "${auth_body:-}" "${auth_out:-}" "${fn_out:-}" "${curl_cfg:-}"; do
    if [ -n "$path" ]; then
      rm -f "$path"
    fi
  done
}
trap cleanup EXIT

if [ -z "$token" ]; then
  need SMOKE_EMAIL
  need SMOKE_PASSWORD
  auth_body="$(mktemp)"
  auth_out="$(mktemp)"
  chmod 600 "$auth_body" "$auth_out"
  SMOKE_EMAIL="$SMOKE_EMAIL" SMOKE_PASSWORD="$SMOKE_PASSWORD" python3 -c \
    'import json, os; print(json.dumps({"email": os.environ["SMOKE_EMAIL"], "password": os.environ["SMOKE_PASSWORD"]}))' \
    > "$auth_body"
  auth_code="$(
    curl -sS --max-redirs 0 -o "$auth_out" -w '%{http_code}' \
      -X POST "$url/auth/v1/token?grant_type=password" \
      -H "apikey: $SMOKE_ANON_KEY" \
      -H "Content-Type: application/json" \
      --data-binary @"$auth_body"
  )"
  if [ "$auth_code" != "200" ]; then
    echo "Anmeldung fehlgeschlagen (HTTP $auth_code). Antwort und Passwort werden nicht ausgegeben." >&2
    exit 1
  fi
  token="$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["access_token"])' "$auth_out")"
  rm -f "$auth_body" "$auth_out"
  auth_body=""
  auth_out=""
fi

fn_out="$(mktemp)"
curl_cfg="$(mktemp)"
chmod 600 "$fn_out" "$curl_cfg"
cat > "$curl_cfg" <<EOF
header = "apikey: ${SMOKE_ANON_KEY}"
header = "Authorization: Bearer ${token}"
header = "Content-Type: application/json"
EOF
unset token

code="$(
  curl -sS --max-redirs 0 -o "$fn_out" -w '%{http_code}' \
    -K "$curl_cfg" \
    -X POST "$url/functions/v1/verify-certificate" \
    --data "{\"document_id\":\"${SMOKE_FOREIGN_DOCUMENT_ID}\"}"
)"
rm -f "$curl_cfg"
curl_cfg=""

echo "HTTP $code"
if [ "$code" = "403" ]; then
  python3 -c 'import pathlib, sys; text = pathlib.Path(sys.argv[1]).read_text()[:300];
print(text if "access_token" not in text and "refresh_token" not in text else "")' "$fn_out"
  echo "Erwartung erfüllt: 403."
  exit 0
fi

if [ "$code" = "400" ]; then
  echo "400: die alte Function ist vermutlich noch live. Es wurde nur document_id gesendet, deshalb bricht sie vor jedem Schreibzugriff ab." >&2
  exit 1
fi

if [ "$code" = "200" ]; then
  echo "200: diese document_id gehört vermutlich dem Testkonto. Die Function kann einen Vorschlag gespeichert haben. Nicht erneut aufrufen." >&2
  exit 1
fi

echo "Unerwartete Antwort. Der Inhalt wird nicht ausgegeben." >&2
exit 1

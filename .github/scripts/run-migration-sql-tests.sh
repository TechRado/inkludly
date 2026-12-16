#!/usr/bin/env bash
# Negative SQL-Tests gegen eine Wegwerf-Datenbank. Kein Live-Projekt.
set -euo pipefail

root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$root"

if [ -n "${PGHOST:-}" ]; then
  psql_base=(psql -v ON_ERROR_STOP=1 -h "$PGHOST" -U "${PGUSER:-postgres}")
else
  psql_base=(sudo -u postgres psql -v ON_ERROR_STOP=1)
fi

"${psql_base[@]}" -d postgres -c "DROP DATABASE IF EXISTS hotfix_qk;"
"${psql_base[@]}" -d postgres -c "CREATE DATABASE hotfix_qk;"
"${psql_base[@]}" -d hotfix_qk -f supabase/tests/min_schema.sql
"${psql_base[@]}" -d hotfix_qk -f supabase/migrations/20261216000100_protect_verification_profiles_bookings.sql
"${psql_base[@]}" -d hotfix_qk -f supabase/migrations/20261216000400_onboarding_booking_rules.sql
"${psql_base[@]}" -d hotfix_qk -f supabase/tests/qk10_forbidden_writes.sql
"${psql_base[@]}" -d hotfix_qk -f supabase/migrations/20261216000800_family_confirms_completion.sql
"${psql_base[@]}" -d hotfix_qk -f supabase/tests/qk12_slot_and_reviews.sql
echo "SQL-Negativtests ok."

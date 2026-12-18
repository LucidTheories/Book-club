#!/usr/bin/env bash
# Starts a throwaway local Postgres, loads our migration, and runs the RLS tests.
# Needs Postgres server tools (initdb, pg_ctl). Usage: npm run test:rls
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
export PATH="$PGBIN:$PATH"
DATA="$(mktemp -d)"
PORT="${PGPORT_TEST:-54329}"

RUN=()
if [ "$(id -u)" = "0" ]; then
  chown postgres "$DATA"
  RUN=(sudo -u postgres env "PATH=$PATH")
  command -v sudo >/dev/null || RUN=(su postgres -s /bin/bash -c)
fi

as_pg() {
  if [ "${RUN[0]:-}" = "su" ]; then "${RUN[@]}" "$(printf '%q ' "$@")"; else "${RUN[@]}" "$@"; fi
}

cleanup() { as_pg pg_ctl -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT

as_pg initdb -D "$DATA" -U postgres -A trust >/dev/null
as_pg pg_ctl -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=''" -w start >/dev/null

PSQL=(psql -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f "$ROOT/supabase/tests/supabase-stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f"; done
"${PSQL[@]}" -f "$ROOT/supabase/tests/rls.test.sql" 2>&1 >/dev/null | sed 's/^psql:[^:]*:[0-9]*: //; s/^NOTICE:  //'
echo "All RLS tests passed."

#!/bin/sh
# Puts a file of backup.sh in place of the database. The database it replaces is kept under another
# name, so a mistake can be undone. With START=no the app stays stopped, to look at the data first.
set -eu
if [ $# -ne 1 ] || [ ! -r "$1" ]; then
  echo "Usage: restore.sh <file of backup.sh>" >&2
  exit 1
fi
exec 3<"$1"
cd "$(dirname "$0")"
old="tavli_before_$(date -u +%Y%m%d%H%M%S)"
sql() {
  docker compose exec -T postgres psql -U tavli -d postgres -v ON_ERROR_STOP=1 -q -c "$1" </dev/null
}

docker compose up -d --wait postgres redis
# The app keeps running until the new database is complete.
sql 'DROP DATABASE IF EXISTS tavli_restored'
sql 'CREATE DATABASE tavli_restored'
docker compose exec -T postgres \
  pg_restore -U tavli -d tavli_restored --exit-on-error --single-transaction <&3

docker compose stop server
sql "ALTER DATABASE tavli RENAME TO $old"
sql 'ALTER DATABASE tavli_restored RENAME TO tavli'
# The open games belong to the old database.
docker compose exec -T redis redis-cli flushall </dev/null >/dev/null
[ "${START:-yes}" = no ] || docker compose up -d --wait
echo "Restored. The database from before is still there as $old."

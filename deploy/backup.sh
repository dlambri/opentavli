#!/bin/sh
# Saves the database to a file in deploy/backups, or in $BACKUP_DIR, while the app runs. Restores
# the file into an empty database next to the real one, because only that proves that it works.
# Removes its own files when they are $KEEP_DAYS days old (14).
# With a file copies.env, which vm/setup-copies.sh makes, it also sends an encrypted copy away.
set -eu
cd "$(dirname "$0")"
# The file holds email addresses, password hashes and secret seeds.
umask 077
directory=${BACKUP_DIR:-./backups}
mkdir -p "$directory"
name="tavli-$(date -u +%Y%m%dT%H%M%SZ).dump"
file="$directory/$name"
check=tavli_backup_check

in_postgres() { docker compose exec -T postgres "$@"; }
sql() { in_postgres psql -U tavli -d "$1" -v ON_ERROR_STOP=1 -qAt -c "$2" </dev/null; }
clean_up() {
  rm -f "${file:?}.part" "${file:?}.age"
  sql postgres "DROP DATABASE IF EXISTS $check" >/dev/null 2>&1 || true
}
trap clean_up EXIT

in_postgres pg_dump -U tavli -d tavli --format=custom </dev/null >"$file.part"
sql postgres "DROP DATABASE IF EXISTS $check" 2>/dev/null
sql postgres "CREATE DATABASE $check"
in_postgres pg_restore -U tavli -d "$check" --exit-on-error --single-transaction <"$file.part"
tables="SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'"
[ "$(sql "$check" "$tables")" = "$(sql tavli "$tables")" ] || {
  echo 'The restored database is not complete.' >&2
  exit 1
}
mv "$file.part" "$file"
find "$directory" -name 'tavli-*.dump' -mtime "+$((${KEEP_DAYS:-14} - 1))" -exec rm -f {} +

if [ -f copies.env ]; then
  set -a
  . ./copies.env
  set +a
  # Whoever gets the copy cannot read it. The key that can is not on this computer.
  age --encrypt --recipient "$AGE_RECIPIENT" --output "$file.age" "$file"
  # R2 compares the checksum. It does not know the request with which old versions of rclone look again.
  rclone copyto --s3-no-head "$file.age" "$COPY_TO/$name.age"
  # A monitoring service raises the alarm when this stops coming.
  [ -z "${PING_URL:-}" ] || curl -fsS -m 20 --retry 3 -o /dev/null "$PING_URL"
fi
echo "$file"

#!/bin/sh
# Saves the database to a file in deploy/backups, or in $BACKUP_DIR, while the app runs.
# Removes its own files that are older than $KEEP_DAYS days (14).
set -eu
cd "$(dirname "$0")"
# The file holds email addresses, password hashes and secret seeds.
umask 077
directory=${BACKUP_DIR:-./backups}
mkdir -p "$directory"
file="$directory/tavli-$(date -u +%Y%m%dT%H%M%SZ).dump"

docker compose exec -T postgres pg_dump -U tavli -d tavli --format=custom >"$file.part"
# A file that cannot be read back is not a backup.
docker compose exec -T postgres pg_restore --file=- <"$file.part" >/dev/null
mv "$file.part" "$file"

find "$directory" -name 'tavli-*.dump' -mtime "+${KEEP_DAYS:-14}" -exec rm -f {} +
echo "$file"

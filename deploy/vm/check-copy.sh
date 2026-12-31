#!/usr/bin/env bash
# Proves that the saved key opens the newest copy in Cloudflare R2: restores it into an empty database
# next to the real one, counts what is in it, and removes it again. In the virtual machine.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
set -a
. ./copies.env
set +a
read -rsp 'Key that starts with AGE-SECRET-KEY- (not shown, not stored): ' key; echo
[[ $key =~ ^AGE-SECRET-KEY-[A-Z0-9]+$ ]] || { echo 'That is not the key.' >&2; exit 1; }
name=$(rclone lsf "$COPY_TO" 2>/dev/null | sort | tail -1)
[ -n "$name" ] || { echo 'There is no copy.' >&2; exit 1; }
check=tavli_copy_check
work=$(mktemp -d)
sql() { docker compose exec -T postgres psql -U tavli -d "$1" -v ON_ERROR_STOP=1 -qAt -c "$2" </dev/null; }
clean_up() {
  rm -rf "${work:?}"
  sql postgres "DROP DATABASE IF EXISTS $check" >/dev/null 2>&1 || true
}
trap clean_up EXIT
rclone copyto "$COPY_TO/$name" "$work/copy.age" 2>/dev/null
printf '%s\n' "$key" | age --decrypt --identity - --output "$work/copy.dump" "$work/copy.age"
sql postgres "DROP DATABASE IF EXISTS $check" 2>/dev/null
sql postgres "CREATE DATABASE $check"
docker compose exec -T postgres pg_restore -U tavli -d "$check" --exit-on-error --single-transaction <"$work/copy.dump"
counts="SELECT (SELECT count(*) FROM users) || ' accounts, ' || (SELECT count(*) FROM matches) || ' matches'"
echo "The key works. $name was restored as a test: $(sql "$check" "$counts")."

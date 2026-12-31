#!/usr/bin/env bash
# Starts a version whose images vm/send.sh has brought, in the virtual machine: ./update.sh <version>
# Makes a backup first, and goes back to the version before when the new one does not get healthy.
set -euo pipefail
cd "$(dirname "$0")/.."
version=${1:?Usage: update.sh <version>}
[[ $version =~ ^[0-9a-f]{7,40}$ ]] || { echo 'That is not a version.' >&2; exit 1; }
previous=$(sed -n 's/^VERSION=//p' .env)
docker image inspect "localhost/opentavli-server:$version" "localhost/opentavli-web:$version" >/dev/null
start() {
  sed -i "s/^VERSION=.*/VERSION=$1/" .env
  docker compose up -d --wait &&
    curl -fsS -o /dev/null --retry 15 --retry-delay 1 --retry-all-errors http://127.0.0.1:8080/api/health/ready
}
[ "$previous" = none ] || ./backup.sh
if ! start "$version"; then
  docker compose logs --tail 40 server web >&2
  if [ "$previous" != none ]; then
    start "$previous" && echo "Version $version did not start. $previous runs again." >&2
    echo 'If the new version changed the tables, restore the backup made just before.' >&2
  else
    sed -i 's/^VERSION=.*/VERSION=none/' .env
  fi
  exit 1
fi
# Keep only this version and the one before.
docker images --format '{{.Repository}}:{{.Tag}}' 'localhost/opentavli-*' |
  { grep -vE ":($version|$previous)$" || true; } | xargs -r docker rmi >/dev/null
echo "Version $version runs. The one before is $previous."

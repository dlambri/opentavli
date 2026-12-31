#!/usr/bin/env bash
# Opens the site to visitors through Cloudflare Tunnel, in the virtual machine: ./open.sh
# Closes it again: ./open.sh close
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
sed -i '/^COMPOSE_PROFILES=/d' .env
if [ "${1:-}" = close ]; then
  docker compose --profile public rm --stop --force tunnel
  echo 'Closed. The app keeps running, but nobody can reach it.'
  exit
fi
if ! grep -q '^TUNNEL_TOKEN=.' .env; then
  read -rsp 'Token of the tunnel (not shown): ' token; echo
  [[ $token =~ ^[A-Za-z0-9+/=_-]{80,}$ ]] || { echo 'That is not a token.' >&2; exit 1; }
  printf 'TUNNEL_TOKEN=%s\n' "$token" >> .env
fi
echo 'COMPOSE_PROFILES=public' >> .env
docker compose up -d --wait
echo 'Open.'

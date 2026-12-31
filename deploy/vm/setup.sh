#!/usr/bin/env bash
# Makes the settings of the public site, once, in the virtual machine: ./setup.sh opentavli.org
# Asks for the key of the email service. All other secrets are random and new.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[ ! -e .env ] || { echo '.env already exists. Nothing was changed.' >&2; exit 1; }
domain=${1:?Usage: setup.sh <domain>}
[[ $domain =~ ^[a-z0-9.-]+$ ]] || { echo 'That is not a domain.' >&2; exit 1; }
read -rsp 'Resend API key for this site (not shown): ' key; echo
[[ $key =~ ^re_[A-Za-z0-9_]+$ ]] || { echo 'That is not a Resend key.' >&2; exit 1; }
cat > .env <<EOF
COMPOSE_FILE=compose.yml:compose.vm.yml
VERSION=none
SITE_ADDRESS=:80
ORIGIN=https://$domain
POSTGRES_PASSWORD=$(openssl rand -hex 32)
COOKIE_SECRET=$(openssl rand -hex 32)
METRICS_TOKEN=$(openssl rand -hex 32)
PUSH_KEY=$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=')
SMTP_URL=smtps://resend:$key@smtp.resend.com:465
MAIL_FROM="OpenTavli <no-reply@mail.$domain>"
EOF
echo 'Done. Keep a copy of deploy/.env in a safe place, apart from the backups.'

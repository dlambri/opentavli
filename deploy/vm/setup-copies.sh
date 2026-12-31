#!/usr/bin/env bash
# Turns on encrypted copies of the nightly backups in Cloudflare R2, once, in the virtual machine.
# Shows the key that can read them once and does not keep it. Without it, the copies are useless.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[ ! -e copies.env ] || { echo 'copies.env already exists. Nothing was changed.' >&2; exit 1; }
read -rp 'Name of the bucket: ' bucket
read -rp 'Address for S3 clients (https://....r2.cloudflarestorage.com): ' endpoint
read -rp 'Access key ID: ' id
read -rsp 'Secret access key (not shown): ' secret; echo
read -rp 'Address to call after each copy, or empty: ' ping
[[ $bucket =~ ^[a-z0-9-]+$ && $id =~ ^[A-Za-z0-9]+$ && $secret =~ ^[A-Za-z0-9]+$ ]] \
  || { echo 'The bucket or the key is not right.' >&2; exit 1; }
[[ $endpoint =~ ^https://[a-z0-9.]+\.r2\.cloudflarestorage\.com$ ]] || { echo 'The address is not right.' >&2; exit 1; }
[[ -z $ping || $ping =~ ^https://[A-Za-z0-9./_-]+$ ]] || { echo 'The address to call is not right.' >&2; exit 1; }
identity=$(age-keygen 2>/dev/null)
trap 'rm -f copies.env.new' EXIT
cat > copies.env.new <<EOF
AGE_RECIPIENT=$(printf '%s\n' "$identity" | age-keygen -y)
COPY_TO=r2:$bucket
RCLONE_CONFIG_R2_TYPE=s3
RCLONE_CONFIG_R2_PROVIDER=Cloudflare
RCLONE_CONFIG_R2_ENDPOINT=$endpoint
RCLONE_CONFIG_R2_ACCESS_KEY_ID=$id
RCLONE_CONFIG_R2_SECRET_ACCESS_KEY=$secret
RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true
PING_URL=$ping
EOF
echo
echo 'Save this key in your password manager now. It is shown only once:'
printf '%s\n' "$identity" | grep '^AGE-SECRET-KEY-'
read -rp 'Type "saved" when you have it: ' answer
[ "$answer" = saved ] || { echo 'Nothing was changed.' >&2; exit 1; }
clear
mv copies.env.new copies.env
./backup.sh
echo 'Done. The first copy is in the bucket.'

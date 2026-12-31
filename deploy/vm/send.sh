#!/usr/bin/env bash
# Brings a tested version from the test machine to the virtual machine. Run it on your own computer,
# in the repository: deploy/vm/send.sh <commit> <test machine> <virtual machine>
# Both are names for ssh. The images pass through this computer, so the two need no access to each other.
set -euo pipefail
version=$(git rev-parse --short=7 "${1:?Usage: send.sh <commit> <test machine> <virtual machine>}")
from=${2:?}
to=${3:?}
git archive "$version" deploy LICENSE | ssh "$to" tar -x -C /opt/opentavli
ssh "$from" podman save --quiet --multi-image-archive \
  "localhost/opentavli-server:$version" "localhost/opentavli-web:$version" "|" gzip | ssh "$to" docker load
echo "Version $version is there. Start it with: ssh $to /opt/opentavli/deploy/vm/update.sh $version"

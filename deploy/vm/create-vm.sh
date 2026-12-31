#!/usr/bin/env bash
# Creates the virtual machine for the public site on a Linux server with KVM. Run on that server:
#
#   ./create-vm.sh --show-config "ssh-ed25519 AAAA... you@pc"   prints the setup file, changes nothing
#   sudo ./create-vm.sh --check "ssh-ed25519 AAAA... you@pc"    checks only, changes nothing
#   sudo ./create-vm.sh "ssh-ed25519 AAAA... you@pc"            creates the virtual machine
#
# It only adds things: a folder, a network, a network filter, a virtual machine and one firewall
# rule. Other virtual machines, networks and containers are not touched.
set -euo pipefail
umask 077

name=opentavli
folder=/var/lib/libvirt/images/$name
memory_mb=1536
disk_gb=12
bridge=virbr80
host_ip=10.80.0.1
vm_ip=10.80.0.2
mac=52:54:00:80:00:02
image=ubuntu-26.04-server-cloudimg-amd64.img
image_url=https://cloud-images.ubuntu.com/releases/resolute/release-20261212/$image
image_sha256=3deac6366b7ab3a2f0c60e96292362ec707ea245c8a5d3cbdff02f5afaa6f1c0

die() { echo "ERROR: $*" >&2; exit 1; }

mode=create
case "${1:-}" in --show-config|--check) mode=${1#--}; shift ;; esac
key=${1:-}
[[ "$key" =~ ^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp256)\ [A-Za-z0-9+/=]+(\ [A-Za-z0-9_@.-]+)?$ ]] \
  || die "Give the single line from your .pub file, starting with ssh-ed25519, in quotes."

# Ubuntu reads this at the first start. Sign-in works only with the SSH key.
user_data() {
  cat <<EOF
#cloud-config
hostname: $name
timezone: Europe/Zurich
ssh_pwauth: false
users:
  - name: $name
    groups: [adm, docker]
    shell: /bin/bash
    lock_passwd: true
    sudo: 'ALL=(ALL) NOPASSWD:ALL'
    ssh_authorized_keys:
      - '$key'
package_update: true
package_upgrade: true
packages: [docker.io, docker-compose-v2, ufw, unattended-upgrades, age, rclone]
write_files:
  # The privacy notice promises that logs with IP addresses are deleted after 6 months.
  - path: /etc/systemd/journald.conf.d/opentavli.conf
    content: |
      [Journal]
      Storage=persistent
      MaxRetentionSec=183day
      MaxFileSec=1day
      SystemMaxUse=1500M
  - path: /etc/apt/apt.conf.d/60opentavli
    content: |
      Unattended-Upgrade::Automatic-Reboot "true";
      Unattended-Upgrade::Automatic-Reboot-Time "04:30";
  - path: /etc/systemd/system/opentavli-backup.service
    content: |
      [Unit]
      Description=OpenTavli backup of the database
      After=docker.service
      ConditionPathExists=/opt/opentavli/deploy/.env
      [Service]
      Type=oneshot
      User=$name
      ExecStart=/opt/opentavli/deploy/backup.sh
      TimeoutStartSec=30min
  - path: /etc/systemd/system/opentavli-backup.timer
    content: |
      [Unit]
      Description=OpenTavli backup every night
      [Timer]
      OnCalendar=*-*-* 02:45:00
      Persistent=true
      [Install]
      WantedBy=timers.target
runcmd:
  - [sh, -c, 'fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo "/swapfile none swap sw 0 0" >> /etc/fstab']
  - [install, -d, -o, $name, -g, $name, -m, '0750', /opt/opentavli]
  - [systemctl, daemon-reload]
  - [systemctl, enable, opentavli-backup.timer]
  - [ufw, allow, from, $host_ip, to, any, port, '22', proto, tcp]
  - [ufw, --force, enable]
power_state:
  mode: reboot
  message: Setup finished
EOF
}

network_config() {
  cat <<EOF
version: 2
ethernets:
  main:
    match: { macaddress: '$mac' }
    addresses: [$vm_ip/30]
    routes: [{ to: default, via: $host_ip }]
    nameservers: { addresses: [9.9.9.9, 1.1.1.1] }
EOF
}

if [ "$mode" = show-config ]; then user_data; exit; fi

# --- Checks. Nothing is changed until all of them pass. ---
[ "$(id -u)" = 0 ] || die "Run this with sudo."
export LIBVIRT_DEFAULT_URI=qemu:///system
for tool in virsh virt-install cloud-localds qemu-img curl ufw; do
  command -v "$tool" >/dev/null || die "$tool is missing."
done
[ ! -e "$folder" ] || die "$folder already exists. Nothing was changed."
if virsh dominfo "$name" &>/dev/null; then die "A VM called $name already exists. Nothing was changed."; fi
if virsh net-info "$name" &>/dev/null; then die "A network called $name already exists. Nothing was changed."; fi
if virsh nwfilter-dumpxml "$name" &>/dev/null; then die "A filter called $name already exists. Nothing was changed."; fi
if ip link show "$bridge" &>/dev/null; then die "$bridge already exists. Nothing was changed."; fi
[ -z "$(ip -4 route show root 10.80.0.0/24)" ] || die "The network 10.80.0.0 is already in use."
[[ $(ufw status) == "Status: active"* ]] || die "The firewall ufw is not active. This script needs it."
outside=$(ip -4 route show default | awk '{print $5; exit}')
[ -n "$outside" ] || die "This server has no internet connection."
free_mb=$(awk '/^MemAvailable/ {print int($2 / 1024)}' /proc/meminfo)
[ "$free_mb" -ge $((memory_mb + 1024)) ] || die "Only $free_mb MB of memory is free; $((memory_mb + 1024)) MB is needed."
free_gb=$(df --output=avail -BG /var/lib/libvirt/images | tail -1 | tr -dc 0-9)
[ "$free_gb" -ge $((disk_gb + 6)) ] || die "Only $free_gb GB of disk is free; $((disk_gb + 6)) GB is needed."
echo "Checks passed: $free_mb MB of memory and $free_gb GB of disk are free. Internet through $outside."
[ "$mode" = create ] || exit 0

trap 'echo "ERROR: Stopped before the end. docs/DEPLOYMENT.md shows how to remove what was created." >&2' ERR
work=$(mktemp -d)
trap 'rm -rf "${work:?}"' EXIT

echo "Downloading Ubuntu (about 850 MB)"
install -d -m 0750 -g libvirt-qemu "$folder"
curl --fail --location --no-progress-meter --output "$folder/$image" "$image_url"
echo "$image_sha256  $folder/$image" | sha256sum --check --quiet
qemu-img convert -O qcow2 "$folder/$image" "$folder/system.qcow2"
qemu-img resize -q "$folder/system.qcow2" "${disk_gb}G"
rm "${folder:?}/${image:?}"

user_data > "$work/user-data"
network_config > "$work/network-config"
cloud-localds --network-config "$work/network-config" "$folder/seed.iso" "$work/user-data"

# A network of its own with internet access. Nothing on the home network can reach the VM.
cat > "$work/network.xml" <<EOF
<network>
  <name>$name</name>
  <forward mode='nat'/>
  <bridge name='$bridge' stp='off' delay='0'/>
  <dns enable='no'/>
  <ip address='$host_ip' netmask='255.255.255.252'/>
</network>
EOF
virsh net-define "$work/network.xml"
virsh net-autostart "$name"
virsh net-start "$name"

# The app is public. If someone breaks into the VM, they must not get further: it may answer this
# server on SSH, and otherwise reach only the internet, no private address.
cat > "$work/filter.xml" <<EOF
<filter name='$name' chain='root'>
  <rule action='accept' direction='out' priority='100'>
    <ip dstipaddr='$host_ip' protocol='tcp' srcportstart='22'/>
  </rule>
$(for range in 10.0.0.0/8 100.64.0.0/10 169.254.0.0/16 172.16.0.0/12 192.168.0.0/16; do
  echo "  <rule action='drop' direction='out' priority='200'>"
  echo "    <ip dstipaddr='${range%/*}' dstipmask='${range#*/}'/>"
  echo "  </rule>"
done)
  <rule action='drop' direction='out' priority='200'>
    <mac protocolid='ipv6'/>
  </rule>
</filter>
EOF
virsh nwfilter-define "$work/filter.xml"

# Docker and ufw on this server drop forwarded traffic that no rule allows.
ufw route allow in on "$bridge" out on "$outside" from "$vm_ip" comment 'OpenTavli VM to the internet'

virt-install --name "$name" --memory "$memory_mb" --vcpus 2 --cpu host-passthrough \
  --osinfo linux2024 --import --autostart \
  --disk "path=$folder/system.qcow2,bus=virtio,discard=unmap" \
  --disk "path=$folder/seed.iso,device=cdrom" \
  --network "network=$name,model=virtio,mac.address=$mac,filterref.filter=$name" \
  --graphics none --noautoconsole

echo
echo "The VM $name was created and is setting itself up. This takes several minutes and ends"
echo "with a restart. Then sign in from this server's SSH users with: ssh $name@$vm_ip"

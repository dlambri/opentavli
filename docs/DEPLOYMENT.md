# Deployment

The files in `deploy/` run the whole app on one Linux computer with Docker: Caddy with the web client,
the server, PostgreSQL and Redis. `pnpm test:deployment` builds them, plays, destroys the database and
restores it, on every push in CI.

## What you need

- A computer with Docker and its Compose plugin (2.24 or newer), and about 2 GB of memory and 5 GB of
  disk. [LOAD.md](LOAD.md) has measurements.
- A domain that points to it, and the ports 80 and 443 open. Close every other port except the one for
  your own access.
- An email service with SMTP. New accounts need the link in an email. Set up SPF, DKIM and DMARC for
  the domain as the service explains, or the emails end up as spam.

## Start

```sh
git clone https://github.com/dlambri/opentavli.git && cd opentavli/deploy
cp .env.example .env && chmod 600 .env
# Fill in .env. Make the three secrets with: openssl rand -hex 32
docker compose up -d --build --wait
```

Caddy gets a certificate for the domain by itself and renews it. The server creates its tables when it
starts. Then:

1. Open the site and play a game against the computer.
2. Create an account and open the link in the email.
3. Make that account an administrator: `docker compose exec server node src/tools/admin.ts <name>`.
   The page "Administration" then appears in the menu.

## Behind another web server

If another web server already owns the ports 80 and 443 and speaks HTTPS, set in `.env`:

- `SITE_ADDRESS=:80`, `HTTP_PORT=127.0.0.1:8080` and `HTTPS_PORT=127.0.0.1:8443`, and send the domain
  to port 8080. It must pass WebSockets on and set `X-Forwarded-For`.
- `UPSTREAM_PROXIES` to the address or network it comes from, as Caddy sees it. For a web server on
  the same computer, that is usually the gateway of the Docker network. Without it, all visitors
  together share the limits meant for one address.
- `CLIENT_IP_HEADER=Cf-Connecting-Ip` when that web server is Cloudflare or a Cloudflare Tunnel.

`ORIGIN` stays the address that visitors see. The app needs HTTPS: browsers keep its cookies and
install it only from a secure address.

Without Docker or Caddy, run `node src/main.ts` in `apps/server` with the variables of
[.env.example](../.env.example), `NODE_ENV=production` and `TRUSTED_PROXIES`, and serve
`apps/web/dist` with the headers of `deploy/Caddyfile`.

## In a virtual machine behind Cloudflare Tunnel

This is how opentavli.org runs. No port is open, and the virtual machine reaches the internet but not the
network at home. A second computer, the test machine, builds each version and tries it out first.

1. On the server with KVM: `./create-vm.sh --check "<your public SSH key>"` with `sudo`, then the same
   without `--check`. The script is `deploy/vm/create-vm.sh`. It makes a virtual machine with 1.5 GB of
   memory and 12 GB of disk, with Docker, a firewall, and logs that are deleted after 6 months. Security
   updates restart it at 4:30 when they need to.
2. On your own computer, give the virtual machine a name in `~/.ssh/config`: `HostName 10.80.0.2`,
   `User opentavli`, `ProxyJump <the server>`.
3. On the test machine, build both images from a commit and try them:
   `podman build -f deploy/Dockerfile --target server -t localhost/opentavli-server:<commit> .`, and the
   same with `web`. `<commit>` has 7 characters.
4. On your own computer: `deploy/vm/send.sh <commit> <test machine> <virtual machine>`.
5. In the virtual machine, in `/opt/opentavli/deploy`: `vm/setup.sh <domain>` asks for the key of Resend and
   makes all other secrets. `vm/update.sh <commit>` starts the app, which only the virtual machine itself
   can reach at port 8080.
6. `vm/setup-copies.sh` turns on encrypted copies of the backups in Cloudflare R2. Use a key for this one
   bucket only, in the EU, a lock of 7 days, and a rule that deletes files after 13 days.
7. In Cloudflare, create a tunnel that sends the domain to `http://web:80`. `vm/open.sh` asks for its token
   and opens the site. `vm/open.sh close` takes it offline again.

For a new version, repeat the steps 3 and 4 and run `vm/update.sh <commit>`. It makes a backup, and starts
the version before again when the new one does not get healthy. The commands below work there too, except
those that build. The backup runs every night at 2:45: `journalctl -u opentavli-backup`.

`vm/check-copy.sh` asks for the key and restores the newest copy as a test, without touching the app. Run it
after `vm/setup-copies.sh` and now and then. To read a copy elsewhere: `age --decrypt --identity <file with the key> --output tavli.dump <copy>`, then "Restore".

To remove the virtual machine with **all its data**, on the server, with `sudo`: `virsh destroy opentavli`,
`virsh undefine opentavli`, `virsh net-destroy opentavli`, `virsh net-undefine opentavli`,
`virsh nwfilter-undefine opentavli`, delete the folder `/var/lib/libvirt/images/opentavli`, and remove the
rule with the comment "OpenTavli VM to the internet" from `ufw status numbered`.

## Update

```sh
cd tavli/deploy
./backup.sh
git pull
docker compose up -d --build --wait
```

Running matches continue after the restart, and the clocks get the lost time back. Changes of the
tables happen at the start and cannot be undone, so going back to an older version needs the backup.
An open or installed app takes the new version when all its windows have been closed.

## Backup

`./backup.sh` saves the database while the app runs, restores the file into an empty database as a test,
and removes its own files after 14 days (`KEEP_DAYS`). Run it every night with cron:

```
15 3 * * * cd /home/you/tavli/deploy && ./backup.sh >> backup.log 2>&1
```

With systemd, a timer does the same and also runs after a night in which the computer was off:

```ini
# ~/.config/systemd/user/tavli-backup.service
[Service]
Type=oneshot
ExecStart=%h/tavli/deploy/backup.sh

# ~/.config/systemd/user/tavli-backup.timer
[Timer]
OnCalendar=*-*-* 03:15:00
Persistent=true
[Install]
WantedBy=timers.target
```

Turn it on with `systemctl --user enable --now tavli-backup.timer` and
`loginctl enable-linger`, and try it with `systemctl --user start tavli-backup.service`.

- **Copy the files to another computer.** A backup on the same disk is lost together with it.
- **Keep them secret.** They hold email addresses, password hashes, chat, and the seeds of matches in
  play. Only the owner can read the files. Encrypt the copies.
- **Keep `.env` as well**, apart from the backups. With another `COOKIE_SECRET`, everyone is signed out, and
  with another `PUSH_KEY`, nobody gets notifications until they turn them on again.
- Redis needs no backup. The server fills it again.
- An account that was deleted after a backup comes back when you restore it. Delete it again.

## Privacy

The page `/privacy` shows who runs the site. An administrator enters it on the page `/admin`. Until then,
`OPERATOR_NAME`, `OPERATOR_ADDRESS` and `OPERATOR_EMAIL` from the environment count. Its texts (`apps/web/src/privacy-texts/`) are written for opentavli.org: a server in Switzerland, Cloudflare,
Resend, backups for 14 days and logs for 6 months. Change them if any of this is different for you.

Logs contain IP addresses, and nothing here deletes them by age. Docker and journald only limit their
size. Write the log of the server to a file, and let logrotate delete it in time (`daily`,
`rotate 183`, `maxage 183`).

## Restore

```sh
./restore.sh backups/tavli-20270101T031500Z.dump
```

The app stops only while the databases change places. The one from before stays under the name that the
script prints. When all is well, remove it:

```sh
docker compose exec postgres psql -U tavli -d postgres -c 'DROP DATABASE tavli_before_...'
```

On a new computer, follow "Start" with the old `.env` first, then restore.

## Watching over it

- `https://<domain>/api/health/ready` answers 200 while the server, PostgreSQL and Redis work. Let an
  outside service ask every minute and tell you when it does not.
- `docker compose logs server` has one line of JSON per request and error. The lines contain IP
  addresses, but no emails, passwords, tokens or seeds. Docker keeps the latest 50 MB per service.
- `/api/metrics` is for Prometheus and is not public. A Prometheus in the network `tavli_inside` reads
  `http://server:3001/api/metrics` with `METRICS_TOKEN` as its bearer token. Watch
  `tavli_message_duration_seconds` (95% under 50 ms), `tavli_errors_total`,
  `tavli_database_waiting` (more than 0 for long means that PostgreSQL is too slow) and
  `nodejs_eventloop_lag_p99_seconds`.
- Update the images of PostgreSQL, Redis, Caddy and Node every month:
  `docker compose build --pull && docker compose pull --ignore-buildable && docker compose up -d --wait`.
  A new major version of PostgreSQL needs a backup and a restore.

## Limits

One server process owns all live matches, so do not start a second one. A restart interrupts play for a
few seconds.

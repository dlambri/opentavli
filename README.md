# OpenTavli

A free, ad-free, fast web platform for tavli (Greek backgammon): Portes, Plakoto and Fevga.
In early development. See [docs/PROGRESS.md](docs/PROGRESS.md) for what works.

## Run it

You need Node.js 24, pnpm 10 and Docker.

```sh
pnpm install
docker compose up -d --wait
pnpm dev
```

Open http://localhost:5173. Local games, also against the computer, need no server or
database, so you can skip Docker to try them. To try online play on one computer, open the link of
a match in a private window or another browser, because each browser is one guest.

Emails, such as the link that confirms a new account, do not leave your computer in development.
Read them at http://localhost:8026.

To make an account a moderator, who sees reports and can mute or suspend accounts:

```sh
pnpm --filter @opentavli/server moderator <name>
```

Add `off` to take it away again. It uses the same `DATABASE_URL` as the server.

Run `pnpm check` for lint, types and unit tests, `pnpm test:integration` for
server tests (needs Docker), and `pnpm e2e` for browser tests (needs Docker and Chrome).

More: [architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md),
[third-party licenses](docs/THIRD_PARTY.md).

Licensed under the [GNU AGPL v3](LICENSE).

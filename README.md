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

Open http://localhost:5173. Without Docker the app still starts, but reports that its
database is unavailable.

Run `pnpm check` for lint, types and unit tests, and `pnpm e2e` for browser tests (needs Chrome).

More: [architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md),
[third-party licenses](docs/THIRD_PARTY.md). No license has been chosen for this project yet.

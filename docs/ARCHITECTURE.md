# Architecture

## Layout

| Path                | Role                                                      | Exists from |
| ------------------- | --------------------------------------------------------- | ----------- |
| `apps/web`          | React client (Vite, TanStack Query, Zustand, SVG board)   | Phase 0     |
| `apps/server`       | Fastify HTTP API, WebSockets, matchmaking, clocks         | Phase 0     |
| `packages/protocol` | Shared Zod schemas, types and product constants           | Phase 0     |
| `packages/rules`    | Pure rules, position format, game notation, match scoring | Phase 1     |
| `packages/dice`     | Verifiable dice: commitments, derivation, verification    | Phase 1     |
| `packages/engine`   | Bot and analysis, in worker threads and Web Workers       | Phase 5     |
| `tools/training`    | Offline Python/PyTorch self-play and weight export        | Phase 7     |

A directory is created when it has real content, not before.

## Runtime

The browser talks to the server over HTTP for resources and WebSockets for play. PostgreSQL
is the source of truth. Redis holds only what can be rebuilt: matchmaking queues, presence and
pub/sub. The server validates every input with a Zod schema from `packages/protocol`.

`GET /api/health/live` says the process runs. `GET /api/health/ready` returns 200 only when
PostgreSQL and Redis both answer, and 503 otherwise.
`GET /api/metrics` has numbers for Prometheus (`metrics.ts`): times of messages and requests, errors,
database connections, matches and sockets.

In production, Caddy serves the client and passes `/api` on. See [DEPLOYMENT.md](DEPLOYMENT.md),
[SECURITY.md](SECURITY.md) and [LOAD.md](LOAD.md).

## Rules

A `GameState` is a plain JSON value: variant, config, player to move, checker counts per player,
and which checkers are pinned. It has no turn-in-progress; a partial turn is a list of steps
passed separately. `packages/rules/README.md` defines the position format and notation.

`legalTurns` searches the steps of a roll with memoization and returns one turn per distinct
resulting position. Any other order of steps reaching a legal end is also accepted by
`applyTurn` and offered by `legalNextSteps`. The search runs in this order: configured
restrictions decide which end positions are acceptable, then the maximum number of dice is
taken over those, then the larger-die rule applies.

An independent brute-force generator, with a different board representation, lives in the tests
and is compared with the optimized one.

## Web client

`packages/rules/src/play.ts` is a pure reducer over a list of actions, used for every match.
`apps/web/src/game` keeps a local match with it: `saved-game.ts` stores and replays the list, and
`store.ts` connects it to Zustand and the browser's dice. `apps/web/src/online` follows a match on
the server: `match-client.ts` owns the WebSocket, takes part in the seed exchange, and shows only
what the server has confirmed. `apps/web/src/ui` renders both with the same `Table`. `geometry.ts` maps players' points to places
on the board, seen from the player at the bottom. All texts are in `src/i18n/`, one file per language. English is part of the first page, and
`i18n.ts` loads another language when somebody uses it.

The build adds a manifest, a content policy and a service worker (`apps/web/build` and
`apps/web/service-worker`). The worker saves every file of the client, including the networks, so
everything that needs no server works offline. It does not exist in development.

## Engine

`packages/engine` judges positions and chooses turns for the bot and the analysis. In the browser it runs only in a Web Worker (`apps/web/src/engine`), which is a separate
file that loads on first use. On the server it only compares finished rated matches, in a worker
thread (`apps/server/src/moderation/compare-worker.ts`).

- **Evaluators** estimate the average points per game for the player to roll, from -2 to 2. Each
  variant has a small neural network, which loads on first use, and heuristics that count features
  such as the race, blocked dice, blots and pinned checkers. The heuristics take over when a network
  cannot be loaded or is damaged.
- **Training** happens offline in `tools/training`. Node plays the games with `packages/rules` and writes
  positions, and PyTorch fits the network and exports it with a checksum. The app needs no Python.
  Tests compare the forward pass in TypeScript with PyTorch's results.
- **Search.** Level 5 and the analysis take the turns that look best and average each over the 21
  distinct rolls of the opponent. The levels differ only in this search and in how much they may
  give away.
- **No secrets.** The engine receives a position and the current roll, never seeds or future rolls.

`packages/engine/README.md` explains the levels, the analysis and how the weights were found.

## Saved games and tools

- **Matches on one device** are put aside in the browser's storage (`game/saved-games.ts`), as the same list
  of actions as the current one. The server never gets them.
- **Tools** use what exists: the analysis board, the editor, the puzzles and the dice check. The table of
  opening rolls asks the engine when the page opens. `game/text.ts` turns a replayed game into the text
  format of `packages/rules` and back.
- **The history of tavli** (`learn/history.ts`) has its texts in `history-texts/`, one file per language.

## Learning

- **Lessons** (`apps/web/src/learn/lessons.ts`) are positions, rolls and goals. The board itself allows only
  legal turns, and a goal checks the position after the turn. Their texts are in
  `lesson-texts/` and not in `i18n/`, so that they load only with the lessons.
- **Rules** (`learn/rules.ts`) are the positions, rolls and moves of the pictures on the page with the rules.
  Tests check each picture against `packages/rules`. The texts are in `rule-texts/`, one file per language.
- **Puzzles** (`apps/web/src/learn/puzzles`) are made offline by `packages/engine/tools/puzzles.ts` and come
  with their solutions, so they work even if the engine does not start.
- **The editor** (`apps/web/src/game/edit.ts`) changes a `GameState` one checker at a time and keeps to what
  `validateState` accepts. Its position is in the address, like in the analysis board.
- **Progress** in lessons and puzzles stays in the browser.

## Replay

`apps/web/src/game/replay.ts` splits a list of actions into games and turns with the same reducer.
The list comes from the local match, or from `GET /api/matches/:id/record`, which answers only after
the match has ended. Position links carry the position behind `#`, so the server never sees it.

## Dice

`packages/dice/README.md` specifies commitments, byte layout and derivation. The same
synchronous code runs in Node and the browser. The server can know future rolls during a match:
the scheme detects later changes to committed inputs but cannot prove that the server did not
leak rolls or cancel matches selectively before they started.

## Online play

One `LiveMatch` per match (`apps/server/src/matches`) is the only authority while the match is in
memory. Commands from players, timers and restarts go through its queue one at a time. Each is
checked, written to PostgreSQL with its sequence number and idempotency key, and then broadcast.
If a write fails, the copy in memory is dropped and the clients reconnect to a fresh one.

- **Log.** A match is its list of actions: rolls, turns, resignations, timeouts, and `resume`,
  which marks a restart and moves only the clock. State and clocks are never stored, only replayed.
- **Seed exchange.** Joining creates the server seed and publishes its hash. Each client sends its
  hash. When both are recorded, both are shown, and each client reveals its seed only if its own
  hash and the server's are unchanged. A missing or wrong seed cancels the match before it starts.
- **Clients** send `seq`, the number of actions they have seen, and a random key. An outdated `seq`
  is rejected; a known key is answered without repeating the action. After a reconnection the
  client gets a full snapshot and sends an unanswered action again with the same key.
- **More time and pauses.** A proposal is in memory only. When the opponent accepts, one action goes into
  the log: `addTime`, `pause` or `continue`. They move the clocks and never the game, like `resume`, so the
  reducer of the rules does not know them. A paused match rejects every other action.
- **Long matches.** Paused matches and those without a clock leave memory when nobody is connected, and
  come back from the log. After 90 days without play they end without a result.
- **Restart.** The server notes every 2 seconds that it is alive. On start it resumes unfinished
  matches and gives back the time since the last note.
- **Sessions.** `sessions.ts` finds out who asks: a guest, an account, or both. A guest is a random token in a signed, HttpOnly, Secure, SameSite=Strict cookie. The
  database holds only its SHA-256. Requests that change something, and WebSockets, must come from
  a configured origin.
- **Secrets.** Seeds are never logged. `safeError` removes query parameters from database errors.

## Accounts, ratings and pairing

- **Accounts** (`apps/server/src/accounts`) use Argon2id from Node itself, in its thread pool. Tokens
  of sessions and email links are stored as SHA-256 hashes. A link carries its token behind `#`, so
  that it reaches no log. Answers do not tell whether an address has an account.
- **A seat** in a match belongs to a guest or to an account. Someone who signs in keeps the seats
  taken as a guest. Deleting an account empties its seats and removes the rest.
- **Ratings** (`apps/server/src/ratings`) change in the same transaction that writes the last action
  and marks the match as finished. Only a match that is being played can finish, and
  `rating_changes` has one row per match and seat, so no repetition can count twice.
- **The lobby** (`matches/lobby.ts`) is a Redis hash of open matches whose host is connected. Whoever
  removes an entry has claimed it. Quick pairing joins a fitting entry or opens a new match there.
  Requests are handled one at a time. The matches themselves are in PostgreSQL, and the server
  lists them again every 5 seconds, so losing Redis loses nothing.

## Community

- **Invitations by name** are matches with `invited_id`. Only that account may join, and only while the
  host has the page open, because the match starts at once. `GET /api/own-matches` lists the invitations
  and unfinished matches of whoever asks, and every page except a match asks for it regularly.
- **Invitations by email** (`accounts/invitation-mail.ts` in the server) are written when a host names an
  account, after the match is stored. The host never waits for the email. The limits count matches, because
  every invitation is one.
- **Notifications** (`apps/server/src/notifications`) go through the push services of the browser makers,
  encrypted for one browser. The server sends them only to the hosts in `PUSH_HOSTS`. An address that no
  longer exists is deleted. The service worker shows them, so development has none.
- **Watching.** The socket of a match also accepts people without a seat. They get the same
  snapshots and actions, but never seeds or chat, and the server closes the connection if they send
  anything. The dice secrets become public only with the transcript, after the match.
- **Chat** goes through the queue of its match and is stored before it is sent. The client chooses the
  id of a message, so a repetition after a lost connection does not show it twice. Whether someone
  may write (account, mute, suspension, block) is read from the database for each message.
- **Social** (`apps/server/src/community`): following, blocking and leaderboards are plain queries.
- **Tournaments** (`apps/server/src/tournaments`) store only their terms, times and players. The status
  follows from the times, and the standings from the finished matches, so nothing can be counted
  twice or lost in a restart. Every 2 seconds, `pairUp` gives opponents to players who are free and
  whose page has asked for news within 15 seconds.
- **Moderation** (`apps/server/src/moderation`). Each decision and its entry in the audit log are one
  transaction. The code never changes or deletes entries. Suspending also ends the matches of the
  account. The first moderator is appointed on the command line of the server.
- **Games for administrators** (`apps/server/src/games`). Matches against the computer run in the browser,
  which reports their actions afterwards (`apps/web/src/game/reports.ts`). The server checks only that they
  are legal, and keeps them apart from online matches, so they never count for a rating. `GameList` puts both
  kinds into one list.
- **Administration** (`apps/server/src/admin`). `Settings` keeps one row of the database in memory, and
  other parts ask it when they need a value. `Admin` changes accounts and writes to the same audit log.
  A restart ends the process in order, and the container starts again.
- **Engine-use signals.** After a rated match, a worker thread compares each real choice with the
  engine's. The sums of the latest 20 matches can create a report, and do nothing else.

One server process owns all live matches. Several processes would need match ownership in Redis.

# Load test

Goal: 95% of player actions processed in under 50 ms with 500 matches at once. **Met: 7.0 ms.**

Measured on 2026-12-29 with `pnpm --filter @opentavli/server load --seconds 60`, on a laptop: Intel Core
i5-1145G7 at 2.60 GHz (4 cores, 8 threads), 16 GB, Windows 11, Node 24.22.3, with PostgreSQL 18 and
Redis 8 in Docker Desktop.

| Time in milliseconds                                  | Half within | 95% within | 99% within | Slowest |
| ----------------------------------------------------- | ----------- | ---------- | ---------- | ------- |
| Action, in the server, with rules and saving (14,636) | 4.5         | 7.0        | 9.0        | 45.7    |
| Action, as the player sees it (14,640)                | 5.4         | 8.8        | 18.3       | 69.5    |
| Lobby and list of live matches (4,786)                | 5.0         | 8.1        | 10.5       | 51.4    |

244 actions per second. The server used 0.29 of a core and 327 MB. No action was refused, and no
connection was lost.

## On the public server

Measured on 2026-12-31 in the virtual machine of opentavli.org: 2 threads of an Intel Core m3-7Y30, 1.5 GB,
with the players on the same two threads. 100 matches, 40 visitors, 40 seconds. 95% of actions took under
14.7 ms in the server and 19.6 ms as the player sees it. The server used 0.21 of a core and 198 MB. No action
was refused. More matches have not been tried there.

## What was simulated

1,000 players in 500 matches of the three games over real WebSockets, with the seed exchange, legal
random turns and about 2 seconds of thought before each action, and 200 people who refresh the lobby.
Three other processes on the same computer play them. The server is the real one with its limits per
address lifted, because all players share one address.

## Where it ends

With 8 times less thought, the same 500 matches reached about 1,240 actions per second, 5 times the load
above. There the server fills its one core, and 95% of actions took up to 205 ms.

## What this does not show

- Players, server and database shared one computer, so there was no internet in between. On a small
  rented server the numbers will differ. Run the test there.
- No match ended in the measured minute, so the end of matches, ratings and tournaments were not part
  of it. Games against the computer run in the browser and do not load the server.
- One minute does not show slow growth of memory over days. Watch the metrics after the launch.

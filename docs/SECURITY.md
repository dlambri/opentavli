# Security review

Done on 2026-12-29 by reading the code, with automatic tests, and with `pnpm audit`. Nobody from
outside has reviewed or attacked the app yet.

To report a problem, use "Report a vulnerability" in the Security tab of the repository, not a public
issue. The owner has to turn this on in the settings of the repository.

## Controls

| Risk                    | Control                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------ |
| Unfair or known dice    | Seed exchange before the match. Seeds are never sent or logged before the end        |
| Illegal play            | The server checks every action with the rules, and owns dice and clocks              |
| Bad input               | A Zod schema for every request and message, limits on their size, random input tests |
| SQL injection           | Only queries with parameters                                                         |
| Scripts in user content | React escapes all text. The content policy allows only files of the site             |
| Foreign sites (CSRF)    | `SameSite=Strict` cookies, and a check of the origin of requests and WebSockets      |
| Framing                 | `frame-ancestors 'none'` and `X-Frame-Options`                                       |
| Stolen passwords        | Argon2id, limits per address and per email, no hint whether an account exists        |
| Stolen database         | Tokens of sessions and links only as SHA-256                                         |
| Stolen cookies          | HttpOnly, Secure, signed. A new password ends all sessions                           |
| Overload                | Limits per address for requests, sockets, emails and new matches, and per seat       |
| Moderators              | Checked on every request, and every decision is logged                               |
| Administrators          | Checked on every request, appointed only on the server, and every change is logged   |
| Notifications           | Sent only to the services of browser makers, encrypted, and never with an email      |
| Reachable services      | PostgreSQL and Redis are only in a Docker network without internet                   |
| Break-in to the server  | Container without root, without capabilities, with a read-only file system           |
| Dependencies            | Fixed versions in the lockfile. `pnpm audit` knows no problem on the day above       |

## Found and fixed in this review

- Behind a proxy, all visitors would have shared the limits of one address. `TRUSTED_PROXIES` names the
  proxies, and a forged `X-Forwarded-For` has no effect.
- Many requests had no limit. Now there is one for all of them, and for the number of open WebSockets
  per address and per seat.
- A NUL character in the name of a player made PostgreSQL fail, and the server answered 503.
- Production started with the public cookie secret of development when it was set. Now it refuses.
- Matches that nobody joined stayed forever. They are deleted after 7 days.
- `drizzle-kit`, a tool for development, used an old esbuild with a known problem.

## Accepted for now

- **Someone who knows an email address can block signing in with it** for a while by using up the
  attempts. The alternative is to allow more guesses of the password. A new password by email still
  works.
- **No second factor** for sign-in, also for moderators and administrators.
- **Many addresses at once** (a distributed attack) need a service in front of the server.
- **Logs contain IP addresses.** The privacy notice says so and how long they are kept, so the
  server has to delete them in time. See [DEPLOYMENT.md](DEPLOYMENT.md).
- **People can use an engine** in another window. The signals only point out accounts to a moderator.
- **Backups are not encrypted** by the script. See [DEPLOYMENT.md](DEPLOYMENT.md).

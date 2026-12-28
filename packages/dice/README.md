# @opentavli/dice

Verifiable dice for online matches, and plain cryptographic dice for local games. The same code
runs in Node and the browser. This page specifies protocol version 1.

## Before a match

1. The server fixes the match ID, player slots and rules config, creates a secret random 32-byte
   seed and publishes its hash.
2. Each client creates a random 32-byte seed and submits only its hash.
3. Once both client hashes are recorded and sent to both players, each client reveals its seed.
   The server checks it against the hash.
4. If a hash or seed is missing or invalid after a short timeout, the match is cancelled before it
   starts. The server never substitutes a seed.
5. The server reveals its own seed only after the match ends.

A hash is SHA-256 over the 32 raw seed bytes. Seeds and hashes are written as 64 lowercase
hexadecimal digits.

## Deriving a roll

Each block of bytes is HMAC-SHA256. The key is the raw 32-byte server seed. The message is, in
this order, with every integer an unsigned 32-bit big-endian number:

| Field                           | Bytes    |
| ------------------------------- | -------- |
| Protocol version (1)            | 4        |
| Length of the match ID in bytes | 4        |
| Match ID in UTF-8               | variable |
| Slot 1 seed                     | 32       |
| Slot 2 seed                     | 32       |
| Game number, from 1             | 4        |
| Roll index, from 0 in each game | 4        |
| Counter, from 0 for each roll   | 4        |

Read the 32 bytes of the block in order. Skip any byte of 252 or more, since 252 is the largest
multiple of 6 in a byte and keeping the rest would favor low dice. Any other byte `b` is a die of
`(b mod 6) + 1`. The first two dice are the roll, and later bytes are ignored. If a block ends
first, keep the die already found, add 1 to the counter and continue with the next block.

The roll index goes up by one for each roll event. An opening roll is one event with two dice:
slot 1, then slot 2. Each reroll of a tie is a new event, and the starter's first turn is the next.
Only the first game has an opening roll.

`test/vectors.json` holds known results produced by a separate Python implementation. The tests
check them in Node and in a browser.

## What this proves, and what it does not

After the match, anyone can recompute all hashes and rolls with `verifyTranscript`. A client also
passes its own seed, and compares the hashes and rolls with those it saw during the match. This
detects any later change to the committed inputs, and no single party chooses the dice.

**The server can know future rolls during a match.** It holds all three seeds once play begins.
The scheme cannot prove that the server did not leak rolls to someone, or that it did not
selectively cancel matches before they started.

Local and offline games use `rollLocalDice`, which the server cannot verify.

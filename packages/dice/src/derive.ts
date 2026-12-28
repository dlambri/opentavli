import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import {
  bytesToHex,
  concatBytes,
  hexToBytes,
  randomBytes,
  utf8ToBytes,
} from '@noble/hashes/utils.js';

/** Part of every derivation. Raise it whenever the derivation or the seed exchange changes. */
export const DICE_PROTOCOL_VERSION = 1;

/** 32 bytes as 64 lowercase hexadecimal digits. */
export type Hex32 = string;
export type DiceRoll = readonly [number, number];

export interface RollInput {
  serverSeed: Hex32;
  matchId: string;
  /** Slot 1, then slot 2. */
  clientSeeds: readonly [Hex32, Hex32];
  /** Counted from 1. */
  gameNumber: number;
  /** Counted from 0 in each game. */
  rollIndex: number;
}

/** The largest multiple of 6 that fits in a byte. Bytes from here up would bias the dice. */
const BYTE_LIMIT = 252;

function parseHex32(text: string): Uint8Array {
  if (!/^[0-9a-f]{64}$/.test(text)) throw new Error('Expected 64 lowercase hexadecimal digits');
  return hexToBytes(text);
}

function uint32(value: number): Uint8Array {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new Error('Expected an unsigned 32-bit integer');
  }
  return Uint8Array.of(value >>> 24, value >>> 16, value >>> 8, value);
}

export const createSeed = (): Hex32 => bytesToHex(randomBytes(32));

/** The SHA-256 hash of the 32 raw seed bytes, published before the seed is revealed. */
export const commitSeed = (seed: Hex32): Hex32 => bytesToHex(sha256(parseHex32(seed)));

/** Takes two dice from blocks of random bytes, asking for block 0, 1, 2 and so on as needed. */
export function diceFromBlocks(block: (counter: number) => Uint8Array): DiceRoll {
  let first: number | undefined;
  for (let counter = 0; ; counter++) {
    for (const byte of block(counter)) {
      if (byte >= BYTE_LIMIT) continue;
      const die = (byte % 6) + 1;
      if (first !== undefined) return [first, die];
      first = die;
    }
  }
}

/** The dice of one roll event. The package README specifies every byte. */
export function deriveRoll(input: RollInput): DiceRoll {
  if (!input.matchId.isWellFormed()) throw new Error('The match ID is not valid Unicode');
  const key = parseHex32(input.serverSeed);
  const matchId = utf8ToBytes(input.matchId);
  const prefix = concatBytes(
    uint32(DICE_PROTOCOL_VERSION),
    uint32(matchId.length),
    matchId,
    parseHex32(input.clientSeeds[0]),
    parseHex32(input.clientSeeds[1]),
    uint32(input.gameNumber),
    uint32(input.rollIndex),
  );
  return diceFromBlocks((counter) => hmac(sha256, key, concatBytes(prefix, uint32(counter))));
}

/** Dice for local and offline games, from the cryptographic generator. Not verifiable. */
export const rollLocalDice = (): DiceRoll => diceFromBlocks(() => randomBytes(8));

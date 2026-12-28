import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  commitSeed,
  createSeed,
  DICE_PROTOCOL_VERSION,
  deriveRoll,
  rollLocalDice,
  verifyTranscript,
  type DiceTranscript,
  type RollRecord,
} from '../src/index.ts';
import { diceFromBlocks } from '../src/derive.ts';
import vectors from './vectors.json' with { type: 'json' };

const seedOf = (byte: number): string => byte.toString(16).padStart(2, '0').repeat(32);

/** Critical value of chi-square with 35 degrees of freedom at p = 0.001. */
const CHI_SQUARE_LIMIT = 66.62;

function chiSquare(count: number, roll: (i: number) => readonly [number, number]): number {
  const seen = Array<number>(36).fill(0);
  for (let i = 0; i < count; i++) {
    const [a, b] = roll(i);
    const cell = (a - 1) * 6 + b - 1;
    seen[cell] = (seen[cell] ?? 0) + 1;
  }
  const expected = count / 36;
  return seen.reduce((sum, n) => sum + (n - expected) ** 2 / expected, 0);
}

describe('known vectors', () => {
  it.each(vectors.commitments)('commits to seed $seed', ({ seed, hash }) => {
    expect(commitSeed(seed)).toBe(hash);
    expect(createHash('sha256').update(Buffer.from(seed, 'hex')).digest('hex')).toBe(hash);
  });

  it.each(vectors.rolls)('derives game $gameNumber roll $rollIndex of "$matchId"', (vector) => {
    const [first = '', second = ''] = vector.clientSeeds;
    expect(deriveRoll({ ...vector, clientSeeds: [first, second] })).toEqual(vector.dice);
  });

  it('matches a direct use of node:crypto', () => {
    const u32 = (n: number) => {
      const buffer = Buffer.alloc(4);
      buffer.writeUInt32BE(n);
      return buffer;
    };
    const id = Buffer.from('παρτίδα');
    const key = Buffer.from(seedOf(7), 'hex');
    for (let rollIndex = 0; rollIndex < 200; rollIndex++) {
      const message = Buffer.concat([
        u32(DICE_PROTOCOL_VERSION),
        u32(id.length),
        id,
        Buffer.from(seedOf(8) + seedOf(9), 'hex'),
        u32(4),
        u32(rollIndex),
        u32(0),
      ]);
      const bytes = [...createHmac('sha256', key).update(message).digest()];
      const expected = bytes.filter((b) => b < 252).map((b) => (b % 6) + 1);
      expect(
        deriveRoll({
          serverSeed: seedOf(7),
          matchId: 'παρτίδα',
          clientSeeds: [seedOf(8), seedOf(9)],
          gameNumber: 4,
          rollIndex,
        }),
      ).toEqual(expected.slice(0, 2));
    }
  });
});

describe('derivation', () => {
  it('skips bytes from 252 up and moves to the next counter when a block runs out', () => {
    const blocks = [
      new Uint8Array(32).fill(255),
      new Uint8Array(32).fill(252).with(31, 251),
      new Uint8Array(32).with(0, 254).with(1, 3),
    ];
    const counters: number[] = [];
    const dice = diceFromBlocks((counter) => {
      counters.push(counter);
      return blocks[counter] ?? new Uint8Array(32);
    });
    expect(dice).toEqual([6, 4]);
    expect(counters).toEqual([0, 1, 2]);
  });

  it('rejects malformed input', () => {
    const input = {
      serverSeed: seedOf(1),
      matchId: 'm',
      clientSeeds: [seedOf(2), seedOf(3)] as [string, string],
      gameNumber: 1,
      rollIndex: 0,
    };
    expect(() => deriveRoll({ ...input, serverSeed: 'ab' })).toThrow();
    expect(() => deriveRoll({ ...input, serverSeed: seedOf(171).toUpperCase() })).toThrow();
    expect(() => deriveRoll({ ...input, rollIndex: -1 })).toThrow();
    expect(() => deriveRoll({ ...input, gameNumber: 2 ** 32 })).toThrow();
    expect(() => deriveRoll({ ...input, matchId: '\ud800' })).toThrow();
  });

  it('gives fair dice (chi-square over 72,000 rolls)', { timeout: 60_000 }, () => {
    const statistic = chiSquare(72_000, (rollIndex) =>
      deriveRoll({
        serverSeed: seedOf(21),
        matchId: 'fairness',
        clientSeeds: [seedOf(22), seedOf(23)],
        gameNumber: 1,
        rollIndex,
      }),
    );
    expect(statistic).toBeLessThan(CHI_SQUARE_LIMIT);
  });
});

describe('local dice', () => {
  it('rolls valid dice and creates distinct 32-byte seeds', () => {
    for (let i = 0; i < 1000; i++) {
      for (const die of rollLocalDice()) expect([1, 2, 3, 4, 5, 6]).toContain(die);
    }
    expect(createSeed()).toMatch(/^[0-9a-f]{64}$/);
    expect(createSeed()).not.toBe(createSeed());
  });
});

describe('verifyTranscript', () => {
  const serverSeed = seedOf(31);
  // In this match the opening roll is not a tie. See the tie test for one that is.
  function transcript(matchId = 'verify-1'): DiceTranscript {
    const clientSeeds: [string, string] = [seedOf(32), seedOf(33)];
    const roll = (gameNumber: number, rollIndex: number, type: RollRecord['type']): RollRecord => ({
      gameNumber,
      rollIndex,
      type,
      dice: deriveRoll({ serverSeed, matchId, clientSeeds, gameNumber, rollIndex }),
    });
    const rolls: RollRecord[] = [];
    let index = 0;
    let tied = true;
    while (tied) {
      const opening = roll(1, index++, 'opening');
      rolls.push(opening);
      tied = opening.dice[0] === opening.dice[1];
    }
    rolls.push(roll(1, index, 'turn'), roll(1, index + 1, 'turn'), roll(2, 0, 'turn'));
    return {
      protocolVersion: DICE_PROTOCOL_VERSION,
      matchId,
      serverSeed,
      serverHash: commitSeed(serverSeed),
      clientSeeds,
      clientHashes: [commitSeed(clientSeeds[0]), commitSeed(clientSeeds[1])],
      rolls,
    };
  }
  const tiedId = (): string => {
    for (let i = 0; ; i++) if (transcript(`tie-${i}`).rolls.length > 4) return `tie-${i}`;
  };

  it('accepts an honest transcript, with or without tied opening rolls', () => {
    expect(verifyTranscript(transcript())).toEqual([]);
    expect(verifyTranscript(transcript(tiedId()))).toEqual([]);
    expect(verifyTranscript(transcript(), { slot: 1, seed: seedOf(33) })).toEqual([]);
  });

  it('detects changed seeds, hashes and dice', () => {
    const good = transcript();
    expect(verifyTranscript({ ...good, serverHash: seedOf(0) })).toEqual([
      { type: 'serverHashMismatch' },
    ]);
    expect(verifyTranscript({ ...good, clientHashes: [good.clientHashes[0], seedOf(0)] })).toEqual([
      { type: 'clientHashMismatch', slot: 1 },
    ]);
    const rolls = good.rolls.map((r, i) =>
      i === 2 ? { ...r, dice: [(r.dice[0] % 6) + 1, r.dice[1]] as const } : r,
    );
    expect(verifyTranscript({ ...good, rolls })).toEqual([{ type: 'rollMismatch', position: 2 }]);
  });

  it('detects that the own seed was replaced', () => {
    expect(verifyTranscript(transcript(), { slot: 0, seed: seedOf(99) })).toEqual([
      { type: 'ownSeedNotUsed' },
    ]);
  });

  it('detects skipped, repeated and mislabeled rolls', () => {
    const good = transcript();
    const problems = (rolls: RollRecord[]) =>
      verifyTranscript({ ...good, rolls }).map((problem) => problem.type);
    expect(problems(good.rolls.toSpliced(1, 1))).toContain('rollOutOfSequence');
    expect(problems([...good.rolls, ...good.rolls.slice(-1)])).toContain('rollOutOfSequence');
    expect(problems(good.rolls.slice(1))).toContain('rollOutOfSequence');
    expect(problems(good.rolls.map((r) => ({ ...r, type: 'turn' })))).toContain(
      'rollOutOfSequence',
    );
  });

  it('reports malformed and unsupported transcripts instead of throwing', () => {
    expect(verifyTranscript({ ...transcript(), serverSeed: 'xyz' })).toEqual([
      { type: 'malformed' },
    ]);
    expect(verifyTranscript({ ...transcript(), protocolVersion: 2 })).toEqual([
      { type: 'unsupportedVersion' },
    ]);
  });
});

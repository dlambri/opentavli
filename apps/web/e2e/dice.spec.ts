import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const packageUrl = new URL('../../../packages/dice/', import.meta.url);

interface Vectors {
  commitments: { seed: string; hash: string }[];
  rolls: { dice: number[] }[];
}

test('reaches the server through the web client', async ({ request }) => {
  await expect.poll(async () => (await request.get('/api/health/live')).status()).toBe(200);
});

test('derives the shared dice vectors in the browser', async ({ page }) => {
  const vectors = JSON.parse(
    readFileSync(new URL('test/vectors.json', packageUrl), 'utf8'),
  ) as Vectors;
  await page.goto('/');
  const modulePath = `/@fs${new URL('src/index.ts', packageUrl).pathname}`;
  const computed = await page.evaluate(
    async ([path, { commitments, rolls }]) => {
      const dice = (await import(path)) as {
        commitSeed: (seed: string) => string;
        deriveRoll: (input: unknown) => number[];
      };
      return {
        hashes: commitments.map(({ seed }) => dice.commitSeed(seed)),
        rolls: rolls.map((roll) => dice.deriveRoll(roll)),
      };
    },
    [modulePath, vectors] as const,
  );
  expect(computed.hashes).toEqual(vectors.commitments.map(({ hash }) => hash));
  expect(computed.rolls).toEqual(vectors.rolls.map(({ dice }) => dice));
});

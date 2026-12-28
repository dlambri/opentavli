import { argon2Sync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/accounts/passwords.ts';

describe('passwords', () => {
  it('are stored as salted Argon2id hashes', async () => {
    const [first, second] = await Promise.all([hashPassword('secret'), hashPassword('secret')]);
    expect(first).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$[^$]{22}\$[^$]{43}$/);
    expect(first).not.toBe(second);
    expect(await verifyPassword('secret', first)).toBe(true);
    expect(await verifyPassword('Secret', first)).toBe(false);
  });

  it('are the same however an accent was typed', async () => {
    const stored = await hashPassword('κωδικ\u03cc\u03c2');
    expect(await verifyPassword('κωδικ\u03bf\u0301\u03c2', stored)).toBe(true);
  });

  it('never fit an account that does not exist', async () => {
    expect(await verifyPassword('secret', null)).toBe(false);
  });

  it('can be checked with other parameters than today', async () => {
    const salt = Buffer.alloc(16, 7);
    const hash = argon2Sync('argon2id', {
      message: 'secret',
      nonce: salt,
      memory: 8192,
      passes: 3,
      parallelism: 1,
      tagLength: 32,
    });
    const text = [salt, hash].map((bytes) => bytes.toString('base64').replace(/=+$/, ''));
    const stored = `$argon2id$v=19$m=8192,t=3,p=1$${text.join('$')}`;
    expect(await verifyPassword('secret', stored)).toBe(true);
    expect(await verifyPassword('wrong', stored)).toBe(false);
  });
});

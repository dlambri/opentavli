import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';

/** The minimum that OWASP recommends for Argon2id. Memory is in KiB. */
const MEMORY = 19_456;
const PASSES = 2;
const PARALLELISM = 1;
const HASH_BYTES = 32;

/** Runs in Node's thread pool, not on the event loop. */
const derive = (password: string, salt: Buffer, memory: number, passes: number, lanes: number) =>
  new Promise<Buffer>((resolve, reject) => {
    argon2(
      'argon2id',
      // The same visible password can be typed as different code points.
      {
        message: password.normalize('NFKC'),
        nonce: salt,
        memory,
        passes,
        parallelism: lanes,
        tagLength: HASH_BYTES,
      },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      },
    );
  });

const base64 = (bytes: Buffer): string => bytes.toString('base64').replace(/=+$/, '');

/** Hashes a password in the usual PHC text format, which records the parameters. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, MEMORY, PASSES, PARALLELISM);
  const parameters = `m=${MEMORY},t=${PASSES},p=${PARALLELISM}`;
  return `$argon2id$v=19$${parameters}$${base64(salt)}$${base64(hash)}`;
}

const FORMAT = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([^$]+)\$([^$]+)$/;
let decoy: Promise<string> | undefined;

/** Without a stored hash it takes as long as with one, so that nobody can see the difference. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const against = stored ?? (await (decoy ??= hashPassword(randomBytes(16).toString('hex'))));
  const [, memory, passes, lanes, salt = '', hash = ''] = FORMAT.exec(against) ?? [];
  const expected = Buffer.from(hash, 'base64');
  if (expected.length !== HASH_BYTES) throw new Error('A stored password hash is damaged');
  const actual = await derive(
    password,
    Buffer.from(salt, 'base64'),
    Number(memory),
    Number(passes),
    Number(lanes),
  );
  return timingSafeEqual(actual, expected) && stored !== null;
}

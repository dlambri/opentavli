import { createECDH } from 'node:crypto';
import { sendNotification, WebPushError } from 'web-push';

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Hands notifications to the services of the browser makers. */
export interface Pusher {
  /** Browsers accept notifications only from the server with this key. */
  publicKey: string;
  /** Returns false if the browser no longer wants any. */
  send: (target: PushTarget, payload: string) => Promise<boolean>;
}

/** Nobody wants to hear of an invitation much later. */
const LIFETIME_SECONDS = 60 * 60;
const TIMEOUT_MS = 10_000;
/** The browser has withdrawn its permission, or was removed. */
const GONE = [404, 410];

/** The key is a secret number of 32 bytes on the curve P-256, in base64url. */
export function webPusher(privateKey: string, contact: string): Pusher {
  const curve = createECDH('prime256v1');
  curve.setPrivateKey(Buffer.from(privateKey, 'base64url'));
  const publicKey = curve.getPublicKey().toString('base64url');
  return {
    publicKey,
    send: async ({ endpoint, p256dh, auth }, payload) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
          vapidDetails: { subject: contact, publicKey, privateKey },
          TTL: LIFETIME_SECONDS,
          urgency: 'high',
          timeout: TIMEOUT_MS,
        });
        return true;
      } catch (error) {
        const status = error instanceof WebPushError ? error.statusCode : null;
        if (status !== null && GONE.includes(status)) return false;
        // The original error contains the secret address of the browser, so it is not a cause.
        // eslint-disable-next-line preserve-caught-error
        throw new Error(`The push service answered ${status ?? 'nothing'}`);
      }
    },
  };
}

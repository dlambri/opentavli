import type { Locale } from '@opentavli/protocol';
import { getPushKey, subscribe, unsubscribe } from './online/api.ts';

export type NotificationState = 'unsupported' | 'blocked' | 'off' | 'on';

/** Only the finished build has a service worker, which shows the notifications. */
async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
    return null;
  }
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

export async function notificationState(): Promise<NotificationState> {
  const worker = await registration();
  if (!worker || (await getPushKey()) === null) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return (await worker.pushManager.getSubscription()) ? 'on' : 'off';
}

const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

async function send(subscription: PushSubscription, locale: Locale): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  await subscribe({
    subscription: {
      endpoint: endpoint ?? '',
      keys: { p256dh: keys?.['p256dh'] ?? '', auth: keys?.['auth'] ?? '' },
    },
    locale,
  });
}

/** The browser itself could not turn on notifications, although it has the permission. */
export class BrowserRefusal extends Error {
  override name = 'BrowserRefusal';
}

const RETRY_MS = 2000;

/** Browsers reach the service of their maker for this, which now and then fails the first time. */
async function register(
  worker: ServiceWorkerRegistration,
  key: string,
  retry = true,
): Promise<PushSubscription> {
  try {
    return await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: fromBase64Url(key),
    });
  } catch (error) {
    if (retry) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
      return register(worker, key, false);
    }
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    throw new BrowserRefusal(reason, { cause: error });
  }
}

/** Asks for permission. Must be called by a click. */
export async function turnOnNotifications(locale: Locale): Promise<void> {
  if ((await Notification.requestPermission()) !== 'granted') return;
  const [worker, key] = await Promise.all([registration(), getPushKey()]);
  if (!worker || key === null) return;
  // One made for an older key of the server would never get anything.
  await (await worker.pushManager.getSubscription())?.unsubscribe();
  const subscription = await register(await navigator.serviceWorker.ready, key);
  try {
    await send(subscription, locale);
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
}

export async function turnOffNotifications(): Promise<void> {
  const subscription = await (await registration())?.pushManager.getSubscription();
  if (!subscription) return;
  await subscription.unsubscribe();
  await unsubscribe(subscription.endpoint);
}

/** Tells the server the current language, and the address if the browser has changed it. */
export async function refreshNotifications(locale: Locale): Promise<void> {
  const subscription = await (await registration())?.pushManager.getSubscription();
  if (subscription) await send(subscription, locale);
}

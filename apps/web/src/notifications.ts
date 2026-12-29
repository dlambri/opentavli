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

/** Asks for permission. Must be called by a click. */
export async function turnOnNotifications(locale: Locale): Promise<void> {
  if ((await Notification.requestPermission()) !== 'granted') return;
  const [worker, key] = await Promise.all([registration(), getPushKey()]);
  if (!worker || key === null) return;
  // One made for an older key of the server would never get anything.
  await (await worker.pushManager.getSubscription())?.unsubscribe();
  const subscription = await worker.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: fromBase64Url(key),
  });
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

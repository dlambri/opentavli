import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { subscribe as sendToServer } from './online/api.ts';
import { BrowserRefusal, turnOnNotifications } from './notifications.ts';

vi.mock('./online/api.ts', () => ({
  getPushKey: () => Promise.resolve('AQID'),
  subscribe: vi.fn(() => Promise.resolve()),
  unsubscribe: vi.fn(() => Promise.resolve()),
}));

const subscription = {
  toJSON: () => ({ endpoint: 'https://push.example/1', keys: { p256dh: 'p', auth: 'a' } }),
  unsubscribe: () => Promise.resolve(true),
};
const register = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(sendToServer).mockClear();
  register.mockReset();
  const worker = {
    pushManager: { getSubscription: () => Promise.resolve(null), subscribe: register },
  };
  const serviceWorker = {
    getRegistration: () => Promise.resolve(worker),
    ready: Promise.resolve(worker),
  };
  vi.stubGlobal('navigator', { serviceWorker });
  const Notification = { requestPermission: () => Promise.resolve('granted') };
  vi.stubGlobal('Notification', Notification);
  vi.stubGlobal('window', { PushManager: {}, Notification });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('tries again when the browser cannot reach its service the first time', async () => {
  register
    .mockRejectedValueOnce(new DOMException('push service error', 'AbortError'))
    .mockResolvedValueOnce(subscription);
  const done = turnOnNotifications('en');
  await vi.runAllTimersAsync();
  await done;
  expect(register).toHaveBeenCalledTimes(2);
  expect(sendToServer).toHaveBeenCalledOnce();
});

test('reports the reason of a browser that keeps refusing', async () => {
  register.mockRejectedValue(new DOMException('push service error', 'AbortError'));
  const failure = turnOnNotifications('en').catch((error: unknown) => error);
  await vi.runAllTimersAsync();
  const error = await failure;
  expect(error).toBeInstanceOf(BrowserRefusal);
  expect(error).toHaveProperty('message', 'AbortError: push service error');
  expect(sendToServer).not.toHaveBeenCalled();
});
